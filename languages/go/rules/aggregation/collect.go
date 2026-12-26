package aggregation

import (
	"go/ast"
	"go/types"

	"github.com/milkeclair/forme/languages/go/facts"
)

type block struct {
	aliases   map[types.Object]string
	file      facts.Source
	locals    map[types.Object]facts.GenerationPath
	functions map[types.Object]string
}

func Collect(files []facts.Source, scope facts.Scope) []facts.Aggregation {
	results := []facts.Aggregation{}

	functions := producers(files, scope)
	for _, file := range files {
		if file.IsTest() || scope[file.Path].Generated {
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
	scan.aliases = map[types.Object]string{}
	scan.locals = map[types.Object]facts.GenerationPath{}
	var results []facts.Aggregation

	for _, statement := range body.List {
		switch item := statement.(type) {
		case *ast.AssignStmt:
			scan.assign(item)
		case *ast.ReturnStmt:
			for _, expr := range item.Results {
				if _, ok := scan.file.TypesInfo.TypeOf(expr).Underlying().(*types.Slice); ok && scan.record(expr) {
					result := facts.Aggregation{Location: scan.file.Location(expr.Pos()), Paths: []facts.GenerationPath{scan.trace(expr)}}
					results = append(results, result)
				}
			}
		default:
			scan.invalidate(statement)
		}
	}

	return results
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

func producers(files []facts.Source, scope facts.Scope) map[types.Object]string {
	functions := map[types.Object]string{}

	for _, file := range files {
		if file.IsTest() || scope[file.Path].Generated {
			continue
		}

		for _, decl := range file.File.Decls {
			if fn, ok := decl.(*ast.FuncDecl); ok {
				functions[file.TypesInfo.Defs[fn.Name]] = file.Location(fn.Name.Pos())
			}
		}
	}

	return functions
}
