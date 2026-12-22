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
	file.Add(facts.Fact{Kind: "file", File: file.Path, Count: lines(file.Text)})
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
				file.Add(facts.Fact{Kind: "spacing", File: file.Location(start), Spacing: &facts.Spacing{Insert: line, Adjacent: true}})
			}
		}

		previous = callable
	}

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
		file.Add(facts.Fact{Kind: "identifier", File: file.Location(item.Pos()), Name: name})
	}
}

func spacing(file facts.Source, list []ast.Stmt) {
	count, last := 0, 0

	for _, stmt := range list {
		line := file.Fset.PositionFor(stmt.Pos(), false).Line
		if line != last+1 {
			count = 0
		}

		if !variable(stmt) {
			count = 0
			continue
		}

		count++
		if count > 1 {
			file.Add(facts.Fact{Kind: "spacing", File: file.Location(stmt.Pos()), Count: count, Spacing: &facts.Spacing{Insert: line}})
		}

		last = file.Fset.PositionFor(stmt.End(), false).Line
	}
}

func variable(stmt ast.Stmt) bool {
	switch item := stmt.(type) {
	case *ast.AssignStmt:
		return item.Tok == token.DEFINE
	case *ast.DeclStmt:
		decl, ok := item.Decl.(*ast.GenDecl)

		return ok && decl.Tok == token.VAR
	}

	return false
}
