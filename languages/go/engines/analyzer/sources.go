package analyzer

import (
	"go/ast"
	"os"
	"slices"
	"strings"

	"github.com/milkeclair/forme/languages/go/facts"
	"golang.org/x/tools/go/packages"
)

func ProjectSources(loaded []*packages.Package, report *facts.Report) ([]facts.Source, error) {
	var files []facts.Source

	for _, pkg := range loaded {
		for _, file := range pkg.Syntax {
			filename := pkg.Fset.PositionFor(file.Pos(), false).Filename

			relative := facts.ProjectPath(filename)
			// テスト用パッケージは本番ファイルも含むため、重複を除く。
			isTestFile := strings.HasSuffix(relative, "_test.go")
			if relative == "" || ast.IsGenerated(file) || (pkg.ForTest != "") != isTestFile {
				continue
			}

			content, err := os.ReadFile(filename)
			if err != nil {
				return nil, err
			}

			files = append(files, facts.Source{
				Report:  report,
				Package: pkg,
				File:    file,
				Path:    relative,
				Text:    string(content),
			})
		}
	}

	slices.SortFunc(files, func(left, right facts.Source) int {
		return strings.Compare(left.Path, right.Path)
	})

	return files, nil
}
