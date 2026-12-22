package facts

import (
	"go/ast"
	"go/token"
	"go/types"
	"path/filepath"
	"strings"

	"golang.org/x/tools/go/packages"
)

type Source struct {
	*Report
	*packages.Package
	File *ast.File
	Path string
	Text string
}

func Relative(filename string) string {
	name, err := filepath.Abs(".")
	if err != nil {
		return ""
	}

	relative, err := filepath.Rel(name, filename)
	if err != nil || strings.HasPrefix(relative, ".."+string(filepath.Separator)) {
		return ""
	}

	return filepath.ToSlash(relative)
}

func (source Source) Location(pos token.Pos) string {
	position := source.Fset.PositionFor(pos, false)
	position.Filename = Relative(position.Filename)

	return position.String()
}

func (source Source) Test() bool { return strings.HasSuffix(source.Path, "_test.go") }

func (source Source) Local(typ types.Type) *types.Struct {
	base := types.Unalias(typ)
	if ptr, ok := base.(*types.Pointer); ok {
		base = types.Unalias(ptr.Elem())
	}

	if named, ok := base.(*types.Named); ok {
		symbol := named.Obj()

		filename := source.Fset.PositionFor(symbol.Pos(), false).Filename
		if !symbol.Pos().IsValid() || Relative(filename) == "" {
			return nil
		}
	}

	shape, _ := base.Underlying().(*types.Struct)

	return shape
}
