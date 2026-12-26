package aggregation

import (
	"go/ast"
	"go/token"
	"go/types"

	"github.com/milkeclair/forme/languages/go/facts"
)

type block struct {
	aliases   map[types.Object]string
	file      facts.Source
	locals    map[types.Object]facts.GenerationPath
	functions map[token.Position]string
}

func Collect(files []facts.Source, scope facts.Scope) []facts.Aggregation {
	results := []facts.Aggregation{}

	functions := producers(files, scope)
	for _, file := range files {
		if scope[file.Path].Generated {
			continue
		}

		scan := block{file: file, functions: functions}
		for node := range ast.Preorder(file.File) {
			if body, ok := node.(*ast.BlockStmt); ok {
				results = append(results, scan.returns(body)...)
			}
		}
	}

	return results
}

func (scan block) returns(body *ast.BlockStmt) []facts.Aggregation {
	var results []facts.Aggregation

	for index, statement := range body.List {
		returned, ok := statement.(*ast.ReturnStmt)
		if !ok {
			continue
		}

		for _, expr := range returned.Results {
			if _, ok := scan.file.TypesInfo.TypeOf(expr).Underlying().(*types.Slice); ok {
				results = append(results, scan.evaluate(expr, body.List[:index]))
			}
		}
	}

	return results
}

func (scan block) evaluate(expr ast.Expr, before []ast.Stmt) facts.Aggregation {
	result := facts.Aggregation{Location: scan.file.Location(expr.Pos()), Paths: []facts.GenerationPath{}}
	if !scan.record(expr) {
		result.Excluded = "構造体のスライスではありません。"

		return result
	}

	scan.aliases = map[types.Object]string{}
	scan.locals = map[types.Object]facts.GenerationPath{}
	target := scan.file.TypesInfo.Uses[facts.IdentifierOf(expr)]
	path := flow{block: scan, target: target}
	result.Paths = path.paths(before, expr)
	scan.checkConstruction(expr, result.Paths)

	return result
}

func (scan block) invalidate(node ast.Node) {
	for child := range ast.Preorder(node) {
		if identifier, ok := child.(*ast.Ident); ok {
			object := scan.file.TypesInfo.Uses[identifier]
			delete(scan.locals, object)
			delete(scan.aliases, object)
		}
	}
}

func (scan block) assign(item *ast.AssignStmt) {
	if len(item.Lhs) != 1 || len(item.Rhs) != 1 {
		scan.invalidate(item)

		return
	}

	identifier, ok := item.Lhs[0].(*ast.Ident)
	if !ok {
		scan.invalidate(item)

		return
	}

	source := item.Rhs[0]

	object := scan.file.TypesInfo.ObjectOf(identifier)
	if scan.record(source) {
		result := scan.trace(source)
		scan.invalidate(source)
		scan.locals[object] = result
	} else if name := facts.IdentifierOf(source); name != nil {
		scan.aliases[object] = scan.producer(name)
	} else {
		delete(scan.aliases, object)
		scan.invalidate(item)
	}
}

func (scan block) record(expr ast.Expr) bool {
	typ := scan.file.TypesInfo.TypeOf(expr)
	if typ == nil {
		return false
	}

	if slice, ok := typ.Underlying().(*types.Slice); ok {
		typ = slice.Elem()
	}

	_, ok := typ.Underlying().(*types.Struct)

	return ok
}

// テスト用パッケージと本番で同じ宣言の型オブジェクトが異なるため、ソース位置を照合する。
func producers(files []facts.Source, scope facts.Scope) map[token.Position]string {
	functions := map[token.Position]string{}

	for _, file := range files {
		if scope[file.Path].Generated {
			continue
		}

		for _, decl := range file.File.Decls {
			if fn, ok := decl.(*ast.FuncDecl); ok {
				functions[file.Fset.PositionFor(fn.Name.Pos(), false)] = file.Location(fn.Name.Pos())
			}
		}
	}

	return functions
}
