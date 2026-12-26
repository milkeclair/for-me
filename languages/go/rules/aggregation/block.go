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

func (scan block) invalidate(node ast.Node) {
	for child := range ast.Preorder(node) {
		if identifier, ok := child.(*ast.Ident); ok {
			object := scan.file.TypesInfo.Uses[identifier]
			delete(scan.locals, object)
			delete(scan.aliases, object)
		}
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
