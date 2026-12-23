package rules

import (
	"strconv"

	"github.com/milkeclair/forme/languages/go/facts"
	"golang.org/x/tools/go/packages"
)

// テスト用パッケージには本番ファイルも含まれる。テスト自身が追加した import だけを起点にする。
func testDependencies(files []facts.Source) map[string]bool {
	var imports []*packages.Package

	for _, file := range files {
		if !file.IsTest() {
			continue
		}

		for _, decl := range file.File.Imports {
			path, err := strconv.Unquote(decl.Path.Value)
			if err == nil && path != file.ForTest && file.Imports[path] != nil {
				imports = append(imports, file.Imports[path])
			}
		}
	}

	dependencies := map[string]bool{}
	packages.Visit(imports, func(pkg *packages.Package) bool {
		dependencies[pkg.PkgPath] = true

		return true
	}, nil)

	return dependencies
}
