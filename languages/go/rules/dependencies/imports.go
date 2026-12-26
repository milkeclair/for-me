package dependencies

import (
	"path"
	"strconv"

	"github.com/milkeclair/forme/languages/go/facts"
)

func moduleDirectory(file string) string {
	dir := path.Dir(file)
	if dir == "." {
		return ""
	}

	return dir
}

type Options struct {
	Groups []string
	Scope  facts.Scope
}

func CollectImports(files []facts.Source, options Options) {
	scope := options.Scope
	groups := append([]string{}, options.Groups...)
	packageDirs := map[string]string{}
	visibility := map[string]facts.Visibility{}

	for _, file := range files {
		if file.IsTest() {
			continue
		}

		packageDirs[file.PkgPath] = moduleDirectory(file.Path)
		access := visibility[file.PkgPath]
		access.Entry = access.Entry || scope[file.Path].Entry
		access.Declared = access.Declared || scope[file.Path].Declared
		visibility[file.PkgPath] = access
	}

	for _, file := range files {
		for _, imp := range file.File.Imports {
			name, err := strconv.Unquote(imp.Path.Value)

			target, ok := packageDirs[name]
			if err != nil || !ok {
				continue
			}

			file.AddFact(file.Location(imp.Pos()), &facts.Import{
				Source:     moduleDirectory(file.Path),
				Target:     target,
				Groups:     groups,
				Visibility: visibility[name],
				Test:       file.IsTest(),
			})
		}
	}
}
