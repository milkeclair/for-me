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

func moduleDirectory(file string) string {
	dir := path.Dir(file)
	if dir == "." {
		return ""
	}

	return dir
}

func CollectImports(files []facts.Source, settings config.Settings) {
	groups := append([]string{}, settings.Groups...)
	packageDirs := map[string]string{}
	visibility := map[string]facts.Visibility{}

	for _, file := range files {
		if file.IsTest() {
			continue
		}

		packageDirs[file.PkgPath] = moduleDirectory(file.Path)
		access := visibility[file.PkgPath]
		access.Entry = access.Entry || settings.IsPublic(file.Path)
		access.Declared = access.Declared || settings.IsModuleExport(file.Path)
		visibility[file.PkgPath] = access
	}

	for _, file := range files {
		for _, imp := range file.File.Imports {
			name, err := strconv.Unquote(imp.Path.Value)

			target, ok := packageDirs[name]
			if err != nil || !ok {
				continue
			}

			file.AddFact(file.Location(imp.Pos()), &facts.Import{
				Source:     moduleDirectory(file.Path),
				Target:     target,
				Groups:     groups,
				Visibility: visibility[name],
				Test:       file.IsTest(),
			})
		}
	}
}

func CollectHelpers(files []facts.Source) {
	consumers := consumerFiles(files)
	for _, file := range files {
		if hasFileConstraints(file) || len(file.File.Decls) != 1 {
			continue
		}

		decl, ok := file.File.Decls[0].(*ast.FuncDecl)
		if !ok || decl.Recv != nil || decl.Name.IsExported() || decl.Body == nil {
			continue
		}

		position := file.Fset.PositionFor(decl.Name.Pos(), false)
		helperCandidate{file, decl}.collect(files, consumers[position])
	}
}

func hasFileConstraints(file facts.Source) bool {
	if file.IsTest() || strings.Contains(file.Text, "//go:build") ||
		strings.Contains(file.Text, "// +build") {
		return true
	}

	return strings.Contains(path.Base(file.Path), "_")
}

type helperCandidate struct {
	file facts.Source
	decl *ast.FuncDecl
}

func (item helperCandidate) collect(files []facts.Source, users map[string]bool) {
	file, callable := item.file, item.decl
	for node := range ast.Preorder(callable.Body) {
		if _, call := node.(*ast.CallExpr); call {
			return
		}
	}

	for _, other := range files {
		if users[other.Path] && other.Path != file.Path && !hasFileConstraints(other) {
			file.AddFact(file.Path, &facts.Helper{
				Lines:      file.LineCount(),
				Statements: len(callable.Body.List),
				Consumers:  len(users),
				Merged:     file.LineCount() + other.LineCount(),
			})

			return
		}
	}
}

func consumerFiles(files []facts.Source) map[token.Position]map[string]bool {
	consumers := map[token.Position]map[string]bool{}

	for _, file := range files {
		for node := range ast.Preorder(file.File) {
			ident, ok := node.(*ast.Ident)
			if !ok {
				continue
			}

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
