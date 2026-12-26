package declarations

import (
	"go/ast"
	"go/types"

	"github.com/milkeclair/forme/languages/go/facts"
	"golang.org/x/tools/go/packages"
	"golang.org/x/tools/go/types/typeutil"
)

func localCallee(pkg *packages.Package, item *ast.CallExpr) *types.Func {
	callable, ok := typeutil.Callee(pkg.TypesInfo, item).(*types.Func)
	if !ok || callable.Pkg() == nil {
		return nil
	}

	filename := pkg.Fset.PositionFor(callable.Pos(), false).Filename
	if facts.ProjectPath(filename) == "" {
		return nil
	}

	return callable
}

func contextOffset(sig *types.Signature) int {
	params := sig.Params()
	if params.Len() > 0 && types.Unalias(params.At(0).Type()).String() == "context.Context" {
		return 1
	}

	return 0
}
