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

func (project Project) CollectUsage(settings config.Settings) (facts.Surface, error) {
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
		return facts.Surface{}, fmt.Errorf("main がない場合は go.publicEntries に公開パッケージを指定してください")
	}

	roots.includeDependencies(loaded)
	roots.collectUsage(files, testDependencies(files))

	return roots.surface(files, settings), nil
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

func (roots entryPoints) collectUsage(files []facts.Source, support map[string]bool) {
	live := functionUsage{
		production: reachableFunctions(roots.production),
		tests:      reachableFunctions(roots.tests),
	}
	recorded := map[string]bool{}

	for _, file := range files {
		if file.IsTest() {
			continue
		}

		owner := facts.Reachability{Production: roots.packages[file.PkgPath], Tests: support[file.PkgPath]}
		if !recorded[file.PkgPath] {
			file.AddFact(file.Path, &facts.PackageUsage{Name: file.PkgPath, Imports: owner})
			recorded[file.PkgPath] = true
		}

		live.collectFunctions(file, owner)
	}
}

type functionUsage struct{ production, tests map[token.Position]bool }

func (live functionUsage) collectFunctions(file facts.Source, owner facts.Reachability) {
	for _, decl := range file.File.Decls {
		callable, ok := decl.(*ast.FuncDecl)
		if !ok || callable.Body == nil {
			continue
		}

		position := file.Fset.PositionFor(callable.Name.Pos(), false)
		file.AddFact(file.Location(callable.Name.Pos()), &facts.FunctionUsage{
			Name:     callable.Name.Name,
			Owner:    owner,
			Calls:    facts.Reachability{Production: live.production[position], Tests: live.tests[position]},
			Exported: callable.Name.IsExported(),
		})
	}
}
