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
	if !ok || callable.Pkg() == nil || facts.Relative(pkg.Fset.PositionFor(callable.Pos(), false).Filename) == "" {
		return nil
	}

	return callable
}

func offset(sig *types.Signature) int {
	if sig.Params().Len() > 0 && types.Unalias(sig.Params().At(0).Type()).String() == "context.Context" {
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
		if id, ok := arg.(*ast.Ident); ok && (id.Name == "true" || id.Name == "false") && file.TypesInfo.Uses[id] == types.Universe.Lookup(id.Name) {
			file.Add(facts.Fact{Kind: "call", Count: len(item.Args) - offset(callable.Signature()), File: file.Location(arg.Pos()), Boolean: true})
			break
		}
	}
}

func (in input) signature(sig *types.Signature, callable *facts.Function) {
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
	if count > 0 && types.Identical(results.At(count-1).Type(), types.Universe.Lookup("error").Type()) {
		count--
	}

	pos := in.file.Location(in.body.Pos())

	const returnLimit = 2
	if count > returnLimit {
		in.file.Error(facts.Finding{File: pos, Rule: "functions/returnCount", Message: "末尾の error を除き、戻り値は2つまでにしてください。"})
	}

	in.file.Add(facts.Fact{Kind: "function", Count: params.Len() - offset(sig), File: pos, Function: callable})
}

func function(file facts.Source, item *ast.FuncDecl) {
	symbol, ok := file.TypesInfo.Defs[item.Name].(*types.Func)
	if !ok {
		return
	}

	decl := definition{symbol}

	callable := &facts.Function{Key: symbol.FullName(), Statements: len(item.Body.List)}
	if item.Recv == nil && !constrained(file) && !symbol.Exported() && item.Type.TypeParams == nil {
		callable.Wrapper = decl.delegates(file.Package, item)
	}

	if !file.Test() {
		callable.Signature = decl.fingerprint(file, item)
	}

	in := input{file, item.Body, callable.Key}
	callable.Key = paramKey(in.key, offset(symbol.Signature()))
	in.signature(symbol.Signature(), callable)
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
		file.Error(facts.Finding{File: file.Location(item.Pos()), Rule: "functions/nesting", Message: "関数のネストは3段以内にしてください。"})
	}

	if len(parents) > 0 {
		if call, ok := parents[len(parents)-1].(*ast.CallExpr); ok && call.Fun != item && callee(file.Package, call) == nil {
			return
		}
	}

	if sig, ok := file.TypesInfo.TypeOf(item).(*types.Signature); ok {
		in := input{file, item.Body, ""}
		in.signature(sig, &facts.Function{Statements: len(item.Body.List)})
	}
}

type definition struct{ symbol *types.Func }

func (decl definition) delegates(pkg *packages.Package, item *ast.FuncDecl) bool {
	if item.Name.Name == "init" || (item.Name.Name == mainName && pkg.Name == mainName) || len(item.Body.List) != 1 {
		return false
	}

	var expr ast.Expr

	switch stmt := item.Body.List[0].(type) {
	case *ast.ReturnStmt:
		if len(stmt.Results) == 1 {
			expr = stmt.Results[0]
		}
	case *ast.ExprStmt:
		expr = stmt.X
	}

	invoke, ok := expr.(*ast.CallExpr)
	if !ok {
		return false
	}

	target := callee(pkg, invoke)

	sig := decl.symbol.Signature()
	if target == nil || target == decl.symbol || target.Signature().Recv() != nil || !types.Identical(sig, target.Type()) || len(invoke.Args) != sig.Params().Len() {
		return false
	}

	for idx, arg := range invoke.Args {
		if id, ok := arg.(*ast.Ident); !ok || pkg.TypesInfo.Uses[id] != sig.Params().At(idx) {
			return false
		}
	}

	return true
}
