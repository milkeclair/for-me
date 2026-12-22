package rules

import (
	"go/ast"
	"go/token"
	"go/types"
	"strings"

	"github.com/milkeclair/forme/languages/go/facts"
)

func Inspect(file facts.Source) {
	comments(file)
	file.Add(file.Path, &facts.File{Lines: lines(file.Text)})
	functionSpacing(file)

	ast.PreorderStack(file.File, nil, func(node ast.Node, parents []ast.Node) bool {
		switch item := node.(type) {
		case *ast.Ident:
			identifier(file, item)
		case *ast.TypeSpec:
			model(file, item)
		case *ast.FuncDecl:
			if item.Body != nil {
				function(file, item)
			}
		case *ast.FuncLit:
			literal{item, parents}.closure(file)
		case *ast.CallExpr:
			call(file, item)
		case *ast.BlockStmt:
			spacing(file, item.List)
		}

		return true
	})
}

func identifier(file facts.Source, item *ast.Ident) {
	symbol := file.TypesInfo.Defs[item]
	if symbol == nil || item.Name == "_" {
		return
	}

	name := item.Name

	if _, ok := symbol.(*types.Func); ok && file.Test() {
		for _, prefix := range []string{"Test", "Fuzz", "Benchmark", "Example"} {
			if tail, found := strings.CutPrefix(name, prefix); found {
				name = tail
				break
			}
		}
	}

	if name != "" {
		file.Add(file.Location(item.Pos()), &facts.Identifier{Name: name})
	}
}

func spacing(file facts.Source, list []ast.Stmt) {
	count, previousEnd := 0, 0

	for _, stmt := range list {
		line := file.Fset.PositionFor(stmt.Pos(), false).Line
		if line != previousEnd+1 {
			count = 0
		}

		if !isVariable(stmt) {
			count = 0
			continue
		}

		count++
		if count > 1 {
			file.Add(file.Location(stmt.Pos()), &facts.Spacing{Declarations: count, Insert: line})
		}

		previousEnd = file.Fset.PositionFor(stmt.End(), false).Line
	}
}

func isVariable(stmt ast.Stmt) bool {
	switch item := stmt.(type) {
	case *ast.AssignStmt:
		return item.Tok == token.DEFINE
	case *ast.DeclStmt:
		decl, ok := item.Decl.(*ast.GenDecl)

		return ok && decl.Tok == token.VAR
	}

	return false
}

func functionSpacing(file facts.Source) {
	var previous *ast.FuncDecl

	for _, decl := range file.File.Decls {
		callable, _ := decl.(*ast.FuncDecl)
		if previous != nil && callable != nil {
			start := callable.Pos()
			if callable.Doc != nil {
				start = callable.Doc.Pos()
			}

			line := file.Fset.PositionFor(start, false).Line
			if line == file.Fset.PositionFor(previous.End(), false).Line+1 {
				file.Add(file.Location(start), &facts.Spacing{Insert: line, Adjacent: true})
			}
		}

		previous = callable
	}
}
