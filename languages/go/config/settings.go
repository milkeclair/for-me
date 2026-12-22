package config

import (
	"path"
	"strings"
)

type Settings struct {
	PublicEntries []string `json:"publicEntries"`
	ModuleExports []string `json:"moduleExports"`
	Groups        []string `json:"groups"`
}

func (settings Settings) IsPublic(file string) bool {
	return matches(file, settings.PublicEntries)
}

func (settings Settings) IsVisible(file string) bool {
	return settings.IsPublic(file) || matches(file, settings.ModuleExports)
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
