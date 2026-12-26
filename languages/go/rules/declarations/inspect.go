package declarations

import (
	"go/ast"
	"go/types"
	"strings"

	"github.com/milkeclair/forme/languages/go/facts"
)

func InspectFiles(files []facts.Source) {
	// 登録と宣言が別ファイルでも、検査順に依存しないようにする。
	fixed := collectContracts(files)
	for _, source := range files {
		fixed.inspectFile(source)
	}
}

func (fixed fixedSignatures) inspectFile(file facts.Source) {
	checkSuppressions(file)
	file.AddFact(file.Path, &facts.File{Lines: file.LineCount()})
	collectFunctionGaps(file)

	ast.PreorderStack(file.File, nil, func(node ast.Node, parents []ast.Node) bool {
		switch item := node.(type) {
		case *ast.Ident:
			collectIdentifier(file, item)
		case *ast.TypeSpec:
			inspectType(file, item)
		case *ast.FuncDecl:
			if item.Body != nil {
				fixed.inspectFunction(file, item)
				collectPhases(file, item)
			}
		case *ast.FuncLit:
			closure{item, parents}.inspect(file, fixed[file.Fset.PositionFor(item.Pos(), false)])
		case *ast.CallExpr:
			inspectCall(file, item)
		case *ast.BlockStmt:
			collectDeclarationRuns(file, item.List)
		}

		return true
	})
}

func collectIdentifier(file facts.Source, item *ast.Ident) {
	symbol := file.TypesInfo.Defs[item]
	if symbol == nil || item.Name == "_" {
		return
	}

	name := item.Name

	if _, ok := symbol.(*types.Func); ok && file.IsTest() {
		for _, prefix := range []string{"Test", "Fuzz", "Benchmark", "Example"} {
			if tail, found := strings.CutPrefix(name, prefix); found {
				name = tail
				break
			}
		}
	}

	if name != "" {
		file.AddFact(file.Location(item.Pos()), &facts.Identifier{Name: name})
	}
}
