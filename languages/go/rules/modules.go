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
	groups := append([]string{}, settings.Groups...)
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

			file.Add(file.Location(imp.Pos()), &facts.Import{
				Source:   directory(file.Path),
				Target:   target,
				Groups:   groups,
				External: public[name],
				Test:     file.Test(),
			})
		}
	}

	helpers(files)
}

func helpers(files []facts.Source) {
	consumers := references(files)
	for _, file := range files {
		if constrained(file) || len(file.File.Decls) != 1 {
			continue
		}

		decl, ok := file.File.Decls[0].(*ast.FuncDecl)
		if !ok || decl.Recv != nil || decl.Name.IsExported() || decl.Body == nil {
			continue
		}

		position := file.Fset.PositionFor(decl.Name.Pos(), false)
		candidate{file, decl}.helper(files, consumers[position])
	}
}

func constrained(file facts.Source) bool {
	if file.Test() || strings.Contains(file.Text, "//go:build") ||
		strings.Contains(file.Text, "// +build") {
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
			file.Add(file.Path, &facts.Helper{
				Lines:      lines(file.Text),
				Statements: len(callable.Body.List),
				Consumers:  len(users),
				Merged:     lines(file.Text) + lines(other.Text),
			})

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
