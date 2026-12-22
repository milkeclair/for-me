package rules

import (
	"fmt"
	"go/ast"
	"go/token"
	"go/types"
	"strings"

	"github.com/milkeclair/forme/languages/go/config"
	"github.com/milkeclair/forme/languages/go/facts"
	"golang.org/x/tools/go/callgraph/rta"
	"golang.org/x/tools/go/packages"
	"golang.org/x/tools/go/ssa"
	"golang.org/x/tools/go/ssa/ssautil"
)

const mainName = "main"

type roots struct {
	production []*ssa.Function
	tests      []*ssa.Function
	packages   map[string]bool
}

func entryPoints(pkgs []*ssa.Package) roots {
	roots := roots{packages: map[string]bool{}}

	for _, pkg := range pkgs {
		if pkg == nil || pkg.Pkg.Name() != mainName || pkg.Func(mainName) == nil {
			continue
		}

		if strings.HasSuffix(pkg.Pkg.Path(), ".test") {
			roots.tests = append(roots.tests, pkg.Func(mainName), pkg.Func("init"))
		} else {
			roots.production = append(roots.production, pkg.Func(mainName), pkg.Func("init"))
			roots.packages[pkg.Pkg.Path()] = true
		}
	}

	return roots
}

type publicFile struct {
	*ast.File
	*types.Info
}

func (roots *roots) expose(pkg *ssa.Package, file publicFile) {
	if pkg == nil {
		return
	}

	roots.packages[pkg.Pkg.Path()] = true
	roots.production = append(roots.production, pkg.Func("init"))

	for _, decl := range file.Decls {
		if callable, ok := decl.(*ast.FuncDecl); ok && callable.Name.IsExported() {
			symbol, ok := file.Defs[callable.Name].(*types.Func)
			if !ok {
				continue
			}

			if value := pkg.Prog.FuncValue(symbol); value != nil {
				roots.production = append(roots.production, value)
			}
		}
	}
}

func reachable(roots []*ssa.Function) map[token.Position]bool {
	seen := map[token.Position]bool{}
	if len(roots) == 0 {
		return seen
	}

	for callable := range rta.Analyze(roots, false).Reachable {
		seen[callable.Prog.Fset.PositionFor(callable.Pos(), false)] = true
	}

	return seen
}

type Project struct {
	Loaded []*packages.Package
	Files  []facts.Source
}

func (project Project) Reachability(settings config.Settings) error {
	loaded, files := project.Loaded, project.Files
	prog, pkgs := ssautil.AllPackages(loaded, ssa.InstantiateGenerics)
	prog.Build()

	roots := entryPoints(pkgs)

	for _, file := range files {
		if !file.Test() && settings.Public(file.Path) {
			roots.expose(prog.Package(file.Types), publicFile{file.File, file.TypesInfo})
		}
	}

	if len(roots.production) == 0 {
		return fmt.Errorf("main がない場合は go.publicEntries に公開パッケージを指定してください")
	}

	for _, pkg := range loaded {
		if roots.packages[pkg.PkgPath] && pkg.ForTest == "" {
			packages.Visit([]*packages.Package{pkg}, func(dep *packages.Package) bool {
				roots.packages[dep.PkgPath] = true

				return true
			}, nil)
		}
	}

	roots.unused(files)

	return nil
}

func (roots roots) unused(files []facts.Source) {
	// テストの入口を本番と分け、テスト専用の呼び出しを区別する。
	live := usage{
		production: reachable(roots.production),
		tests:      reachable(roots.tests),
	}
	reported := map[string]bool{}

	for _, file := range files {
		if file.Test() {
			continue
		}

		if !roots.packages[file.PkgPath] {
			if !reported[file.PkgPath] {
				file.Error(facts.Finding{
					File:    file.Path,
					Rule:    "unused/packages",
					Message: file.PkgPath + " に到達する入口がありません。",
				})
			}

			reported[file.PkgPath] = true
			continue
		}

		live.functions(file)
	}
}

type usage struct{ production, tests map[token.Position]bool }

func (live usage) functions(file facts.Source) {
	for _, decl := range file.File.Decls {
		callable, ok := decl.(*ast.FuncDecl)
		if !ok || callable.Body == nil {
			continue
		}

		position := file.Fset.PositionFor(callable.Name.Pos(), false)
		if live.production[position] {
			continue
		}

		if live.tests[position] {
			file.Error(facts.Finding{
				File:    file.Location(callable.Name.Pos()),
				Rule:    "unused/testOnly",
				Message: callable.Name.Name + " はテストからのみ使われています。",
			})
		} else if callable.Name.IsExported() {
			file.Error(facts.Finding{
				File:    file.Location(callable.Name.Pos()),
				Rule:    "unused/functions",
				Message: callable.Name.Name + " に到達する呼び出しがありません。",
			})
		}
	}
}
