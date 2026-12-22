package rules

import (
	"go/ast"
	"go/token"
	"regexp"
	"strings"

	"github.com/milkeclair/forme/languages/go/facts"
)

var suppression = regexp.MustCompile(`^(nolint\b|lint:(file-)?ignore\b|#nosec\b|revive:disable\b)`)

func comments(file facts.Source) {
	for _, group := range file.File.Comments {
		for _, item := range group.List {
			text := strings.TrimSpace(strings.TrimLeft(item.Text, "/*"))
			if suppression.MatchString(text) {
				file.Error(facts.Finding{
					File:    file.Location(item.Pos()),
					Rule:    "comments/noSuppression",
					Message: "コメントで診断を抑制できません。",
				})
			}
		}
	}
}

func documented(doc *ast.CommentGroup) bool {
	for paragraph := range strings.SplitSeq(doc.Text(), "\n\n") {
		if strings.HasPrefix(paragraph, "Deprecated:") {
			return true
		}
	}

	return false
}

func declarations(file *ast.File) []token.Pos {
	var found []token.Pos
	ast.PreorderStack(file, nil, func(node ast.Node, parents []ast.Node) bool {
		var enclosing *ast.CommentGroup

		if len(parents) > 0 {
			if decl, ok := parents[len(parents)-1].(*ast.GenDecl); ok {
				enclosing = decl.Doc
			}
		}

		var doc *ast.CommentGroup
		var names []*ast.Ident

		switch decl := node.(type) {
		case *ast.FuncDecl:
			doc, names = decl.Doc, []*ast.Ident{decl.Name}
		case *ast.TypeSpec:
			doc, names = decl.Doc, []*ast.Ident{decl.Name}
		case *ast.ValueSpec:
			doc, names = decl.Doc, decl.Names
		case *ast.Field:
			doc, names = decl.Doc, decl.Names
		}

		if documented(doc) || documented(enclosing) {
			for _, name := range names {
				found = append(found, name.Pos())
			}
		}

		return true
	})

	return found
}

func deprecatedPositions(files []facts.Source) map[token.Position]bool {
	marked := map[token.Position]bool{}

	for _, file := range files {
		for _, pos := range declarations(file.File) {
			marked[file.Fset.PositionFor(pos, false)] = true
		}
	}

	return marked
}

func Deprecated(files []facts.Source) {
	marked := deprecatedPositions(files)

	for _, file := range files {
		for node := range ast.Preorder(file.File) {
			ident, ok := node.(*ast.Ident)
			if !ok {
				continue
			}

			symbol := file.TypesInfo.Uses[ident]
			// 他のパッケージの非推奨 API は staticcheck が診断する。
			if symbol == nil || symbol.Pkg() != file.Types {
				continue
			}

			if marked[file.Fset.PositionFor(symbol.Pos(), false)] {
				file.Error(facts.Finding{
					File:    file.Location(ident.Pos()),
					Rule:    "deprecated/api",
					Message: ident.Name + " は非推奨です。",
				})
			}
		}
	}
}
