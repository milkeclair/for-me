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

type entryPoints struct {
	production []*ssa.Function
	tests      []*ssa.Function
	packages   map[string]bool
}

func mainEntries(pkgs []*ssa.Package) entryPoints {
	roots := entryPoints{packages: map[string]bool{}}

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

func (roots *entryPoints) addPublicAPI(pkg *ssa.Package, file publicFile) {
	if pkg == nil {
		return
	}

	roots.packages[pkg.Pkg.Path()] = true
	roots.production = append(roots.production, pkg.Func("init"))

	for _, decl := range file.Decls {
		callable, isFunction := decl.(*ast.FuncDecl)
		if !isFunction || !callable.Name.IsExported() {
			continue
		}

		symbol, ok := file.Defs[callable.Name].(*types.Func)
		if !ok {
			continue
		}

		if value := pkg.Prog.FuncValue(symbol); value != nil {
			roots.production = append(roots.production, value)
		}
	}
}

func reachableFunctions(roots []*ssa.Function) map[token.Position]bool {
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

func (project Project) CheckReachability(settings config.Settings) error {
	loaded, files := project.Loaded, project.Files
	prog, pkgs := ssautil.AllPackages(loaded, ssa.InstantiateGenerics)
	prog.Build()

	roots := mainEntries(pkgs)

	for _, file := range files {
		if !file.IsTest() && settings.IsPublic(file.Path) {
			roots.addPublicAPI(prog.Package(file.Types), publicFile{file.File, file.TypesInfo})
		}
	}

	if len(roots.production) == 0 {
		return fmt.Errorf("main がない場合は go.publicEntries に公開パッケージを指定してください")
	}

	roots.includeDependencies(loaded)
	roots.reportUnused(files, testDependencies(files))

	return nil
}

func (roots entryPoints) includeDependencies(loaded []*packages.Package) {
	for _, pkg := range loaded {
		if roots.packages[pkg.PkgPath] && pkg.ForTest == "" {
			packages.Visit([]*packages.Package{pkg}, func(dep *packages.Package) bool {
				roots.packages[dep.PkgPath] = true

				return true
			}, nil)
		}
	}
}

func (roots entryPoints) reportUnused(files []facts.Source, support map[string]bool) {
	// テストの入口を本番と分け、テスト専用の呼び出しを区別する。
	live := functionUsage{
		production: reachableFunctions(roots.production),
		tests:      reachableFunctions(roots.tests),
	}
	reportedPackages := map[string]bool{}

	for _, file := range files {
		if file.IsTest() {
			continue
		}

		if !roots.packages[file.PkgPath] && !support[file.PkgPath] {
			if !reportedPackages[file.PkgPath] {
				file.AddFinding(facts.Finding{
					File:    file.Path,
					Rule:    "unused/packages",
					Message: file.PkgPath + " に到達する入口がありません。",
				})
			}

			reportedPackages[file.PkgPath] = true
			continue
		}

		live.checkFunctions(file, roots.packages[file.PkgPath])
	}
}

type functionUsage struct{ production, tests map[token.Position]bool }

func (live functionUsage) checkFunctions(file facts.Source, productionPackage bool) {
	for _, decl := range file.File.Decls {
		callable, ok := decl.(*ast.FuncDecl)
		if !ok || callable.Body == nil {
			continue
		}

		position := file.Fset.PositionFor(callable.Name.Pos(), false)
		if live.production[position] || (!productionPackage && live.tests[position]) {
			continue
		}

		if live.tests[position] {
			file.AddFinding(facts.Finding{
				File:    file.Location(callable.Name.Pos()),
				Rule:    "unused/testOnly",
				Message: callable.Name.Name + " はテストからのみ使われています。",
			})
		} else if callable.Name.IsExported() {
			file.AddFinding(facts.Finding{
				File:    file.Location(callable.Name.Pos()),
				Rule:    "unused/functions",
				Message: callable.Name.Name + " に到達する呼び出しがありません。",
			})
		}
	}
}
