package config

import (
	"path"
	"strings"
)

type Settings struct {
	Generated     []string `json:"generated"`
	PublicEntries []string `json:"publicEntries"`
	ModuleExports []string `json:"moduleExports"`
	Groups        []string `json:"groups"`
}

func (settings Settings) IsPublic(file string) bool {
	return matches(file, settings.PublicEntries)
}

func (settings Settings) IsModuleExport(file string) bool {
	return matches(file, settings.ModuleExports)
}

func matches(file string, entries []string) bool {
	for _, entry := range entries {
		pattern := path.Clean(entry)

		base, recursive := strings.CutSuffix(pattern, "/...")
		if recursive && (strings.HasPrefix(file, base+"/") || base == ".") {
			return true
		}

		if pattern == "..." {
			return true
		}

		for _, candidate := range []string{file, path.Dir(file)} {
			if matches, _ := path.Match(pattern, candidate); matches {
				return true
			}
		}
	}

	return false
}

func (settings Settings) IsGenerated(file string) bool {
	for _, output := range settings.Generated {
		if output == file || (strings.HasSuffix(output, "/") && strings.HasPrefix(file, output)) {
			return true
		}
	}

	return false
}
