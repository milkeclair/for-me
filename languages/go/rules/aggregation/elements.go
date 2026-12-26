package aggregation

import (
	"go/ast"
	"go/types"

	"github.com/milkeclair/forme/languages/go/facts"
)

func (scan block) producer(name *ast.Ident) string {
	object := scan.file.TypesInfo.Uses[name]
	if alias := scan.aliases[object]; alias != "" {
		return alias
	}

	return scan.functions[object]
}

func (scan block) computed(record *ast.CompositeLit) bool {
	computed := false
	ast.Inspect(record, func(node ast.Node) bool {
		switch item := node.(type) {
		case *ast.FuncLit:
			return false
		case *ast.CallExpr:
			computed = computed || scan.producer(facts.IdentifierOf(item.Fun)) != ""
		}

		return !computed
	})

	return computed
}

func (scan block) trace(expr ast.Expr) facts.Aggregation {
	result := facts.Aggregation{Sources: []string{}, Types: []string{}, Closed: false}

	switch item := ast.Unparen(expr).(type) {
	case *ast.Ident:
		if saved, ok := scan.locals[scan.file.TypesInfo.Uses[item]]; ok {
			return saved
		}
	case *ast.CompositeLit:
		typ := scan.file.TypesInfo.TypeOf(item)
		if _, ok := typ.Underlying().(*types.Slice); ok {
			return scan.combine(item.Elts)
		}

		result.Closed = true

		result.Types = []string{types.Unalias(typ).String()}
		if scan.computed(item) {
			result.Constructed = 1
		}
	case *ast.CallExpr:
		return scan.call(item, result)
	}

	return result
}

func (scan block) call(item *ast.CallExpr, result facts.Aggregation) facts.Aggregation {
	name := facts.IdentifierOf(item.Fun)

	builtin, ok := scan.file.TypesInfo.Uses[name].(*types.Builtin)
	if ok && builtin.Name() == "append" {
		return scan.combine(item.Args)
	}

	if source := scan.producer(facts.IdentifierOf(item.Fun)); source != "" {
		typ := scan.file.TypesInfo.TypeOf(item)
		if slice, array := typ.Underlying().(*types.Slice); array {
			typ = slice.Elem()
		}

		result.Sources = []string{source}
		result.Types = []string{types.Unalias(typ).String()}
		result.Closed = true
	}

	return result
}

func (scan block) combine(items []ast.Expr) facts.Aggregation {
	result := facts.Aggregation{Sources: []string{}, Types: []string{}, Closed: true}

	for _, item := range items {
		part := scan.trace(item)
		result.Sources = append(result.Sources, part.Sources...)
		result.Types = append(result.Types, part.Types...)
		result.Constructed += part.Constructed
		result.Closed = result.Closed && part.Closed
	}

	return result
}
