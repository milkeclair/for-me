package rules

import (
	"go/ast"
	"go/token"
	"path"
	"strconv"
	"strings"

	"github.com/milkeclair/forme/languages/go/config"
	"github.com/milkeclair/forme/languages/go/facts"
)

func lines(content string) int {
	return strings.Count(strings.TrimSuffix(content, "\n"), "\n") + 1
}

func directory(file string) string {
	dir := path.Dir(file)
	if dir == "." {
		return ""
	}

	return dir
}

func Modules(files []facts.Source, settings config.Settings) {
	dirs := map[string]string{}
	public := map[string]bool{}

	for _, file := range files {
		if !file.Test() {
			dirs[file.PkgPath] = directory(file.Path)
			if settings.Public(file.Path) {
				public[file.PkgPath] = true
			}
		}
	}

	for _, file := range files {
		for _, imp := range file.File.Imports {
			name, err := strconv.Unquote(imp.Path.Value)

			target, ok := dirs[name]
			if err != nil || !ok {
				continue
			}

			edge := &facts.Edge{Source: directory(file.Path), Target: target, Groups: settings.Groups, External: public[name], Test: file.Test()}
			file.Add(facts.Fact{Kind: "import", File: file.Location(imp.Pos()), Edge: edge})
		}
	}

	helpers(files)
}

func helpers(files []facts.Source) {
	consumers := references(files)
	for _, file := range files {
		if !constrained(file) && len(file.File.Decls) == 1 {
			if callable, ok := file.File.Decls[0].(*ast.FuncDecl); ok && callable.Recv == nil && !callable.Name.IsExported() && callable.Body != nil {
				users := consumers[file.Fset.PositionFor(callable.Name.Pos(), false)]
				candidate{file, callable}.helper(files, users)
			}
		}
	}
}

func constrained(file facts.Source) bool {
	if file.Test() || strings.Contains(file.Text, "//go:build") || strings.Contains(file.Text, "// +build") {
		return true
	}

	return strings.Contains(path.Base(file.Path), "_")
}

type candidate struct {
	file facts.Source
	decl *ast.FuncDecl
}

func (item candidate) helper(files []facts.Source, users map[string]bool) {
	file, callable := item.file, item.decl
	for node := range ast.Preorder(callable.Body) {
		if _, call := node.(*ast.CallExpr); call {
			return
		}
	}

	for _, other := range files {
		if users[other.Path] && other.Path != file.Path && !constrained(other) {
			file.Add(facts.Fact{Kind: "helper", File: file.Path, Count: lines(file.Text), Function: &facts.Function{Statements: len(callable.Body.List)}, Helper: &facts.Helper{Consumers: len(users), Merged: lines(file.Text) + lines(other.Text)}})

			return
		}
	}
}

func references(files []facts.Source) map[token.Position]map[string]bool {
	consumers := map[token.Position]map[string]bool{}

	for _, file := range files {
		for node := range ast.Preorder(file.File) {
			ident, _ := node.(*ast.Ident)

			symbol := file.TypesInfo.Uses[ident]
			if symbol == nil {
				continue
			}

			pos := file.Fset.PositionFor(symbol.Pos(), false)
			if consumers[pos] == nil {
				consumers[pos] = map[string]bool{}
			}

			consumers[pos][file.Path] = true
		}
	}

	return consumers
}
