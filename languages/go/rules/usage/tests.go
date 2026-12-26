package usage

import (
	"go/ast"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/milkeclair/forme/languages/go/facts"
)

func testEntry(source *ast.File) bool {
	for _, decl := range source.Decls {
		fn, ok := decl.(*ast.FuncDecl)
		if ok && fn.Recv == nil && testName(fn.Name.Name) {
			return true
		}
	}

	return false
}

func testName(name string) bool {
	for _, prefix := range []string{"Test", "Benchmark", "Example", "Fuzz"} {
		rest, found := strings.CutPrefix(name, prefix)

		first, _ := utf8.DecodeRuneInString(rest)
		if found && !unicode.IsLower(first) {
			return true
		}
	}

	return false
}

func TestUnits(files []facts.Source, scope facts.Scope) []facts.SourceUnit {
	names := declarations{}
	var tests []facts.Source
	units := []facts.SourceUnit{}

	for _, file := range files {
		if file.IsTest() && !scope[file.Path].Generated {
			tests = append(tests, file)
			units = append(units, names.collect(file, testEntry(file.File)))
		}
	}

	for index, file := range tests {
		units[index].Links = names.links(file)
	}

	return units
}
