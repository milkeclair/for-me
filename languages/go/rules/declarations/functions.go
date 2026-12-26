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

func inspectCall(file facts.Source, item *ast.CallExpr) {
	callable := localCallee(file.Package, item)
	if callable == nil {
		checkShapeConversion(file, item)

		return
	}

	for _, arg := range item.Args {
		id, ok := arg.(*ast.Ident)
		if !ok || (id.Name != "true" && id.Name != "false") {
			continue
		}

		if file.TypesInfo.Uses[id] == types.Universe.Lookup(id.Name) {
			file.AddFact(file.Location(arg.Pos()), &facts.Call{
				Arguments: len(item.Args) - contextOffset(callable.Signature()),
				Boolean:   true,
			})
			break
		}
	}
}

type functionBody struct {
	file facts.Source
	body *ast.BlockStmt
	name string
}

func (fn functionBody) inspectSignature(sig *types.Signature) {
	params, results := sig.Params(), sig.Results()
	for index := range params.Len() {
		slot := signatureSlot{functionBody: fn, parameterKey: paramKey(fn.name, index)}
		slot.collectShape(params.At(index), "input")
	}

	output := signatureSlot{functionBody: fn}
	for result := range results.Variables() {
		output.collectShape(result, "output")
	}

	fn.checkReturnCount(results)
}

func (fn functionBody) checkReturnCount(results *types.Tuple) {
	count := results.Len()

	errorType := types.Universe.Lookup("error").Type()
	if count > 0 && types.Identical(results.At(count-1).Type(), errorType) {
		count--
	}

	pos := fn.file.Location(fn.body.Pos())

	const returnLimit = 2
	if count > returnLimit {
		fn.file.AddFinding(facts.Finding{
			File:    pos,
			Rule:    "functions/returnCount",
			Message: "末尾の error を除き、戻り値は2つまでにしてください。",
		})
	}
}

func (fixed fixedSignatures) inspectFunction(file facts.Source, item *ast.FuncDecl) {
	symbol, ok := file.TypesInfo.Defs[item.Name].(*types.Func)
	if !ok {
		return
	}

	decl := definition{symbol}

	sig := symbol.Signature()
	offset := contextOffset(sig)

	callable := &facts.Function{
		HasFixedParameters: fixed[file.Fset.PositionFor(symbol.Pos(), false)],
		Key:                paramKey(symbol.FullName(), offset),
		Statements:         len(item.Body.List),
		Parameters:         sig.Params().Len() - offset,
	}

	privateFunction := item.Recv == nil && !symbol.Exported()

	if privateFunction && item.Type.TypeParams == nil && !file.HasConstraints() {
		callable.Wrapper = decl.forwardsUnchanged(file.Package, item)
	}

	if !file.IsTest() {
		callable.Signature = decl.fingerprint(file, item)
	}

	fn := functionBody{file: file, body: item.Body, name: symbol.FullName()}
	fn.inspectSignature(sig)
	file.AddFact(file.Location(item.Body.Pos()), callable)
}

type closure struct {
	item    *ast.FuncLit
	parents []ast.Node
}

func (expr closure) inspect(file facts.Source, isFixed bool) {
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
		file.AddFinding(facts.Finding{
			File:    file.Location(item.Pos()),
			Rule:    "functions/nesting",
			Message: "関数のネストは3段以内にしてください。",
		})
	}

	if len(parents) > 0 {
		// 外部 API のコールバックは引数の形を変更できない。
		call, ok := parents[len(parents)-1].(*ast.CallExpr)
		if ok && call.Fun != item && localCallee(file.Package, call) == nil {
			return
		}
	}

	if sig, ok := file.TypesInfo.TypeOf(item).(*types.Signature); ok {
		fn := functionBody{file: file, body: item.Body}
		fn.inspectSignature(sig)
		file.AddFact(file.Location(item.Body.Pos()), &facts.Function{
			HasFixedParameters: isFixed,
			Statements:         len(item.Body.List),
			Parameters:         sig.Params().Len() - contextOffset(sig),
		})
	}
}
