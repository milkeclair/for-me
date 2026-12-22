package rules

import (
	"go/ast"
	"go/token"
	"go/types"
	"slices"
	"strconv"

	"github.com/milkeclair/forme/languages/go/facts"
)

func model(file facts.Source, item *ast.TypeSpec) {
	symbol := file.TypesInfo.Defs[item.Name]
	if symbol == nil {
		return
	}

	if item.Assign.IsValid() {
		if _, ok := item.Type.(*ast.Ident); ok && !item.Name.IsExported() && item.TypeParams == nil {
			file.Error(facts.Finding{
				File:    file.Location(item.Pos()),
				Rule:    "types/redundantAlias",
				Message: "非公開の単純な別名を元の型に置き換えてください。",
			})
		}

		return
	}

	if _, ok := item.Type.(*ast.StructType); !ok {
		return
	}

	if shape := file.Local(symbol.Type()); shape != nil {
		file.Add(file.Location(item.Pos()), &facts.Shape{Role: "model", Properties: shape.NumFields()})
	}
}

func conversion(file facts.Source, item *ast.CallExpr) {
	if len(item.Args) != 1 || !file.TypesInfo.Types[item.Fun].IsType() {
		return
	}

	left, namedTarget := file.TypesInfo.TypeOf(item).(*types.Named)

	right, namedSource := file.TypesInfo.TypeOf(item.Args[0]).(*types.Named)
	if !namedTarget || !namedSource || types.Identical(left, right) {
		return
	}

	if left.Obj().Exported() || right.Obj().Exported() {
		return
	}

	shape := file.Local(left)
	if shape != nil && shape.NumFields() >= 3 && types.Identical(shape, right.Underlying()) {
		file.Error(facts.Finding{
			File:    file.Location(item.Pos()),
			Rule:    "types/duplicateShape",
			Message: "直接変換している同じフィールド構成の型を統合してください。",
		})
	}
}

type input struct {
	file facts.Source
	body *ast.BlockStmt
	key  string
}

func (in input) shape(param *types.Var, role string) {
	fields := in.file.Local(param.Type())
	if fields == nil {
		return
	}

	count := fields.NumFields()

	shape := &facts.Shape{Role: role, Properties: count}
	if role == "input" {
		used := in.members(param, count)
		if used > 0 {
			shape.Unused = count - used
		}
	}

	pos := param.Pos()
	if pos == token.NoPos {
		pos = in.body.Pos()
	}

	in.file.Add(in.file.Location(pos), shape)
}

func paramKey(name string, index int) string {
	return name + "#" + strconv.Itoa(index)
}

type accesses struct {
	fields map[int]bool
	reads  int
	total  int
	edges  []*facts.Forward
}

func (in input) members(param *types.Var, count int) int {
	used := accesses{fields: map[int]bool{}}
	ast.PreorderStack(in.body, nil, func(node ast.Node, parents []ast.Node) bool {
		ident, ok := node.(*ast.Ident)
		if !ok || in.file.TypesInfo.Uses[ident] != param {
			return true
		}

		used.total++

		switch expr := parents[len(parents)-1].(type) {
		case *ast.SelectorExpr:
			selection := in.file.TypesInfo.Selections[expr]
			if selection != nil && selection.Kind() == types.FieldVal {
				used.reads++
				used.fields[selection.Index()[0]] = true
			}
		case *ast.CallExpr:
			target := callee(in.file.Package, expr)

			index := slices.Index(expr.Args, ast.Expr(ident))
			if target != nil && in.key != "" && index >= 0 {
				used.edges = append(used.edges, &facts.Forward{
					File:       in.file.Location(ident.Pos()),
					Source:     in.key,
					Target:     paramKey(target.FullName(), index),
					Properties: count,
				})
			}
		}

		return true
	})

	return used.finish(in.file.Report)
}

func (used accesses) finish(report *facts.Report) int {
	// フィールドを参照した後の受け渡しは、単なる転送に含めない。
	if used.total == len(used.edges) {
		for _, edge := range used.edges {
			report.Add(edge.File, edge)
		}
	}

	if used.total != used.reads {
		return 0
	}

	return len(used.fields)
}
