package testflow

import (
	"go/ast"

	"github.com/milkeclair/forme/languages/go/facts"
)

func Collect(files []facts.Source, scope facts.Scope) {
	for _, file := range files {
		if file.IsTest() && !scope[file.Path].Generated {
			inspect(file)
		}
	}
}

func inspect(file facts.Source) {
	var previous *ast.FuncDecl

	for _, decl := range file.File.Decls {
		function, _ := decl.(*ast.FuncDecl)
		if !facts.IsTestCase(function) {
			previous = nil
			continue
		}

		if previous != nil {
			emit(file, edge{previous, function, caseGap()})
		}

		testBody{file, function.Body.List, function.Type.Params}.gaps()
		previous = function
	}
}
