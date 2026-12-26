package usage

import (
	"go/ast"
	"go/token"
	"go/types"
	"slices"

	"github.com/milkeclair/forme/languages/go/facts"
)

type dispatchTables map[types.Object]*ast.CompositeLit

func (tables dispatchTables) collect(file *ast.File, info *types.Info) {
	ast.PreorderStack(file, nil, func(node ast.Node, parents []ast.Node) bool {
		switch decl := node.(type) {
		case *ast.Ident:
			symbol := info.Uses[decl]
			if isMapVariable(symbol) && !indexedCall(decl, parents) {
				// 再代入や別名経由の変更が可能な場合、初期値だけで公開範囲を決めない。
				tables[symbol] = nil
			}
		case *ast.ValueSpec:
			if len(decl.Names) == 1 && len(decl.Values) == 1 {
				tables.register(info.Defs[decl.Names[0]], decl.Values[0])
			}
		case *ast.AssignStmt:
			if decl.Tok == token.DEFINE && len(decl.Lhs) == 1 {
				tables.register(info.Defs[facts.IdentifierOf(decl.Lhs[0])], decl.Rhs[0])
			}
		}

		return true
	})
}

func isMapVariable(symbol types.Object) bool {
	variable, ok := symbol.(*types.Var)
	if !ok {
		return false
	}

	_, isMap := variable.Type().Underlying().(*types.Map)

	return isMap
}

func indexedCall(name *ast.Ident, parents []ast.Node) bool {
	const callDepth = 2
	if len(parents) < callDepth {
		return false
	}

	index, isIndex := parents[len(parents)-1].(*ast.IndexExpr)
	if !isIndex || index.X != name {
		return false
	}

	call, ok := parents[len(parents)-callDepth].(*ast.CallExpr)

	return ok && call.Fun == index
}

func (tables dispatchTables) register(symbol types.Object, value ast.Expr) {
	literal, ok := ast.Unparen(value).(*ast.CompositeLit)
	if !ok || symbol == nil {
		return
	}

	if _, exists := tables[symbol]; !exists && isMapVariable(symbol) {
		tables[symbol] = literal
	}
}

func (scan surfaceScanner) isParameter(value ast.Expr) bool {
	if value == nil {
		return false
	}

	name, named := ast.Unparen(value).(*ast.Ident)
	if !named {
		return false
	}

	variable, ok := scan.file.TypesInfo.Uses[name].(*types.Var)

	return ok && variable.Kind() == types.ParamVar
}

func (scan surfaceScanner) choices(values []ast.Expr) []string {
	var locations []string

	for _, value := range values {
		symbol := scan.file.TypesInfo.Uses[facts.IdentifierOf(value)]
		target := scan.functions[symbol]
		// 一部しか解決できない集合を、公開関数の一覧と誤認しない。
		if target == nil {
			return nil
		}

		if !slices.Contains(locations, target.Location) {
			locations = append(locations, target.Location)
		}
	}

	return locations
}

func (scan surfaceScanner) mapChoices(call *ast.CallExpr) []string {
	index, ok := ast.Unparen(call.Fun).(*ast.IndexExpr)
	if !ok || !scan.isParameter(index.Index) {
		return nil
	}

	symbol := scan.file.TypesInfo.Uses[facts.IdentifierOf(index.X)]

	literal := scan.tables[symbol]
	if literal == nil {
		return nil
	}

	var values []ast.Expr

	for _, item := range literal.Elts {
		pair, ok := item.(*ast.KeyValueExpr)
		if !ok {
			return nil
		}

		values = append(values, pair.Value)
	}

	return scan.choices(values)
}

func (scan surfaceScanner) switchChoices(stmt *ast.SwitchStmt) []string {
	if !scan.isParameter(stmt.Tag) {
		return nil
	}

	var values []ast.Expr

	for _, item := range stmt.Body.List {
		branch, isCase := item.(*ast.CaseClause)
		if !isCase || branch.List == nil {
			continue
		}

		if len(branch.Body) != 1 {
			return nil
		}

		result, ok := branch.Body[0].(*ast.ReturnStmt)
		if !ok || len(result.Results) != 1 {
			return nil
		}

		choice := ast.Unparen(result.Results[0])
		if call, ok := choice.(*ast.CallExpr); ok {
			choice = call.Fun
		}

		values = append(values, choice)
	}

	return scan.choices(values)
}
