package declarations

import (
	"go/ast"
	"go/token"
	"go/types"
	"strings"

	"github.com/milkeclair/forme/languages/go/facts"
)

type testBody struct {
	file       facts.Source
	statements []ast.Stmt
}

func collectPhases(file facts.Source, decl *ast.FuncDecl) {
	if !file.IsTest() || decl.Recv != nil || !strings.HasPrefix(decl.Name.Name, "Test") || len(decl.Type.Params.List) != 1 {
		return
	}

	param := file.TypesInfo.TypeOf(decl.Type.Params.List[0].Type)
	if types.TypeString(param, nil) != "*testing.T" {
		return
	}

	testBody{file, decl.Body.List}.gaps()
}

func (body testBody) assertion(stmt *ast.IfStmt) bool {
	if stmt.Init != nil || stmt.Else != nil || len(stmt.Body.List) != 1 {
		return false
	}

	failure, statement := stmt.Body.List[0].(*ast.ExprStmt)
	if !statement {
		return false
	}

	call, ok := failure.X.(*ast.CallExpr)
	if !ok {
		return false
	}

	method := body.file.TypesInfo.Uses[facts.IdentifierOf(call.Fun)]
	if method == nil || method.Pkg() == nil || method.Pkg().Path() != "testing" {
		return false
	}

	switch method.Name() {
	case "Error", "Errorf", "Fatal", "Fatalf", "Fail", "FailNow":
		return true
	}

	return false
}

func (body testBody) call(stmt ast.Stmt) *ast.AssignStmt {
	assign, assigned := stmt.(*ast.AssignStmt)
	if !assigned || assign.Tok != token.DEFINE || len(assign.Rhs) != 1 {
		return nil
	}

	call, called := assign.Rhs[0].(*ast.CallExpr)
	if !called {
		return nil
	}

	target, ok := body.file.TypesInfo.Uses[facts.IdentifierOf(call.Fun)].(*types.Func)
	if !ok || facts.ProjectPath(body.file.Fset.PositionFor(target.Pos(), false).Filename) == "" {
		return nil
	}

	return assign
}

func (body testBody) action(condition ast.Expr, end int) int {
	inputs := body.inputs(condition)
	match := -1

	for index, stmt := range body.statements[:end] {
		assign := body.call(stmt)
		if assign == nil {
			continue
		}

		for _, lhs := range assign.Lhs {
			if inputs[body.file.TypesInfo.Defs[facts.IdentifierOf(lhs)]] {
				if match >= 0 && match != index {
					return -1
				}

				match = index
			}
		}
	}

	return match
}

// err の確認を呼び出しと一緒に保ち、wsl の err 規約と競合させない。
func (body testBody) guard(expr ast.Expr) bool {
	check, ok := expr.(*ast.BinaryExpr)
	if !ok || check.Op != token.NEQ {
		return false
	}

	errType := types.Universe.Lookup("error").Type()

	return types.Identical(body.file.TypesInfo.TypeOf(check.X), errType) && types.Identical(body.file.TypesInfo.TypeOf(check.Y), types.Typ[types.UntypedNil])
}

func (body testBody) gaps() {
	phases := map[int]string{}

	for index, stmt := range body.statements {
		check, ok := stmt.(*ast.IfStmt)
		if !ok || !body.assertion(check) {
			continue
		}

		action := body.action(check.Cond, index)
		if action >= 0 {
			phases[action] = "act"
		}

		if body.guard(check.Cond) {
			continue
		}

		phases[index] = "verify"
	}

	for index := 1; index < len(body.statements); index++ {
		if phases[index] == "" {
			continue
		}

		before := phases[index-1]
		if before == "" {
			before = "arrange"
		}

		body.emit(index, &facts.TestGap{Before: before, After: phases[index]})
	}
}

func (body testBody) emit(index int, gap *facts.TestGap) {
	file := body.file
	previous := file.Fset.PositionFor(body.statements[index-1].End(), false)
	start := body.statements[index].Pos()

	current := file.Fset.PositionFor(start, false)
	if current.Line == previous.Line+1 && strings.TrimSpace(file.Text[previous.Offset:current.Offset]) == "" {
		gap.Insert = current.Line
		gap.Confirmed = true
		gap.Missing = true
		gap.Reason = "テストの処理段階が変わります。"
		file.AddFact(file.Location(start), gap)
	}
}

func (body testBody) inputs(condition ast.Expr) map[types.Object]bool {
	inputs := map[types.Object]bool{}

	for node := range ast.Preorder(condition) {
		if name, ok := node.(*ast.Ident); ok {
			inputs[body.file.TypesInfo.Uses[name]] = true
		}
	}

	delete(inputs, nil)

	return inputs
}
