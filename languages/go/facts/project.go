package facts

import (
	"golang.org/x/tools/go/packages"
)

const MainName = "main"

type Project struct {
	Loaded []*packages.Package
	Files  []Source
}

type FileScope struct {
	Visibility
	Generated bool
}

type Scope map[string]FileScope
