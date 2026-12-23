package rules

import (
	"go/ast"
	"go/types"

	"github.com/milkeclair/forme/languages/go/config"
	"github.com/milkeclair/forme/languages/go/facts"
)

type publicFunctions map[types.Object]*facts.PublicFunction

func (roots entryPoints) sources(files []facts.Source, settings config.Settings) ([]facts.Source, []string) {
	var production []facts.Source
	inactive := []string{}

	for _, file := range files {
		if file.IsTest() || settings.IsGenerated(file.Path) {
			continue
		}

		if roots.packages[file.PkgPath] {
			production = append(production, file)
		} else if hasBody(file.File) {
			inactive = append(inactive, file.Path)
		}
	}

	return production, inactive
}

func hasBody(file *ast.File) bool {
	for _, decl := range file.Decls {
		switch item := decl.(type) {
		case *ast.FuncDecl:
			return true
		case *ast.GenDecl:
			if len(values(item)) > 0 {
				return true
			}
		}
	}

	return false
}

func (roots entryPoints) surface(files []facts.Source, settings config.Settings) facts.Surface {
	production, inactive := roots.sources(files, settings)
	names := declarations{}
	surface := facts.Surface{Inactive: inactive, Files: []facts.SourceUnit{}, Functions: []*facts.PublicFunction{}, Selectors: [][]string{}}
	functions := publicFunctions{}
	tables := dispatchTables{}

	// ファイルの並びに左右されないよう、利用箇所を調べる前に宣言を揃える。
	for _, file := range production {
		entry := settings.IsPublic(file.Path) || settings.IsModuleExport(file.Path)
		surface.Functions = append(surface.Functions, functions.collect(file, entry)...)
		surface.Files = append(surface.Files, names.collect(file, settings.IsPublic(file.Path)))
		tables.collect(file.File, file.TypesInfo)
	}

	for index, file := range production {
		surface.Files[index].Links = names.links(file)
		scanner := surfaceScanner{file, functions, tables}
		surface.Selectors = append(surface.Selectors, scanner.collectUses()...)
	}

	return surface
}

func (functions publicFunctions) collect(file facts.Source, entry bool) []*facts.PublicFunction {
	var declarations []*facts.PublicFunction

	for _, decl := range file.File.Decls {
		callable, ok := decl.(*ast.FuncDecl)
		if !ok || callable.Recv != nil || !callable.Name.IsExported() {
			continue
		}

		symbol := file.TypesInfo.Defs[callable.Name]
		info := &facts.PublicFunction{
			Name:     callable.Name.Name,
			Location: file.Location(callable.Name.Pos()),
			Entry:    entry,
			Users:    []string{},
		}
		functions[symbol] = info
		declarations = append(declarations, info)
	}

	return declarations
}

type surfaceScanner struct {
	file      facts.Source
	functions publicFunctions
	tables    dispatchTables
}

func (scan surfaceScanner) collectUses() [][]string {
	var groups [][]string

	for node := range ast.Preorder(scan.file.File) {
		var options []string

		switch item := node.(type) {
		case *ast.Ident:
			symbol := scan.file.TypesInfo.Uses[item]
			if target := scan.functions[symbol]; target != nil {
				target.Users = append(target.Users, scan.file.Location(item.Pos()))
			}
		case *ast.CallExpr:
			options = scan.mapChoices(item)
		case *ast.SwitchStmt:
			options = scan.switchChoices(item)
		}

		if len(options) > 1 {
			groups = append(groups, options)
		}
	}

	return groups
}
