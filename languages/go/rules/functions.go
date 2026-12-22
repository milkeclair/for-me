package rules

import (
	"go/ast"
	"go/types"

	"github.com/milkeclair/forme/languages/go/facts"
	"golang.org/x/tools/go/packages"
	"golang.org/x/tools/go/types/typeutil"
)

func callee(pkg *packages.Package, item *ast.CallExpr) *types.Func {
	callable, ok := typeutil.Callee(pkg.TypesInfo, item).(*types.Func)
	if !ok || callable.Pkg() == nil {
		return nil
	}

	filename := pkg.Fset.PositionFor(callable.Pos(), false).Filename
	if facts.Relative(filename) == "" {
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

func call(file facts.Source, item *ast.CallExpr) {
	callable := callee(file.Package, item)
	if callable == nil {
		conversion(file, item)

		return
	}

	for _, arg := range item.Args {
		id, ok := arg.(*ast.Ident)
		if !ok || (id.Name != "true" && id.Name != "false") {
			continue
		}

		if file.TypesInfo.Uses[id] == types.Universe.Lookup(id.Name) {
			file.Add(file.Location(arg.Pos()), &facts.Call{
				Arguments: len(item.Args) - contextOffset(callable.Signature()),
				Boolean:   true,
			})
			break
		}
	}
}

func (in input) signature(sig *types.Signature) {
	params, results := sig.Params(), sig.Results()
	for index := range params.Len() {
		slot := in
		if in.key != "" {
			slot.key = paramKey(in.key, index)
		}

		slot.shape(params.At(index), "input")
	}

	for v := range results.Variables() {
		in.shape(v, "output")
	}

	count := results.Len()

	errorType := types.Universe.Lookup("error").Type()
	if count > 0 && types.Identical(results.At(count-1).Type(), errorType) {
		count--
	}

	pos := in.file.Location(in.body.Pos())

	const returnLimit = 2
	if count > returnLimit {
		in.file.Error(facts.Finding{
			File:    pos,
			Rule:    "functions/returnCount",
			Message: "末尾の error を除き、戻り値は2つまでにしてください。",
		})
	}
}

func function(file facts.Source, item *ast.FuncDecl) {
	symbol, ok := file.TypesInfo.Defs[item.Name].(*types.Func)
	if !ok {
		return
	}

	decl := definition{symbol}

	sig := symbol.Signature()
	offset := contextOffset(sig)

	callable := &facts.Function{
		Key:        paramKey(symbol.FullName(), offset),
		Statements: len(item.Body.List),
		Parameters: sig.Params().Len() - offset,
	}
	if item.Recv == nil && !constrained(file) && !symbol.Exported() && item.Type.TypeParams == nil {
		callable.Wrapper = decl.delegates(file.Package, item)
	}

	if !file.Test() {
		callable.Signature = decl.fingerprint(file, item)
	}

	in := input{file, item.Body, symbol.FullName()}
	in.signature(sig)
	file.Add(file.Location(item.Body.Pos()), callable)
}

type literal struct {
	item    *ast.FuncLit
	parents []ast.Node
}

func (expr literal) closure(file facts.Source) {
	item, parents := expr.item, expr.parents
	depth := 1

	for _, parent := range parents {
		switch parent.(type) {
		case *ast.FuncLit, *ast.FuncDecl:
			depth++
		}
	}

	const nestingLimit = 3
	if depth > nestingLimit {
		file.Error(facts.Finding{
			File:    file.Location(item.Pos()),
			Rule:    "functions/nesting",
			Message: "関数のネストは3段以内にしてください。",
		})
	}

	if len(parents) > 0 {
		// 外部 API のコールバックは引数の形を変更できない。
		call, ok := parents[len(parents)-1].(*ast.CallExpr)
		if ok && call.Fun != item && callee(file.Package, call) == nil {
			return
		}
	}

	if sig, ok := file.TypesInfo.TypeOf(item).(*types.Signature); ok {
		in := input{file, item.Body, ""}
		in.signature(sig)
		file.Add(file.Location(item.Body.Pos()), &facts.Function{
			Statements: len(item.Body.List),
			Parameters: sig.Params().Len() - contextOffset(sig),
		})
	}
}
