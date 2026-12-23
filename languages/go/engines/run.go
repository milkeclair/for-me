package engines

import (
	"fmt"
	"slices"
	"strings"

	"github.com/milkeclair/forme/languages/go/config"
	"github.com/milkeclair/forme/languages/go/engines/analyzer"
	"github.com/milkeclair/forme/languages/go/facts"
	"github.com/milkeclair/forme/languages/go/rules"
	"golang.org/x/tools/go/packages"
)

func Run(settings config.Settings) (*facts.Report, error) {
	options := &packages.Config{
		Mode:       packages.LoadAllSyntax | packages.NeedForTest | packages.NeedModule,
		Tests:      true,
		BuildFlags: []string{"-mod=readonly"},
	}

	loaded, err := packages.Load(options, "./...")
	if err != nil {
		return nil, err
	}

	if packages.PrintErrors(loaded) > 0 {
		return nil, fmt.Errorf("対象の Go モジュールを解析できません")
	}

	report := &facts.Report{Facts: []facts.Fact{}, Findings: []facts.Finding{}}

	files, err := analyzer.ProjectSources(loaded, report)
	if err != nil {
		return nil, err
	}

	project := rules.Project{Loaded: loaded, Files: files}
	if err := project.CollectReachability(settings); err != nil {
		return nil, err
	}

	rules.CollectImports(files, settings)
	rules.CollectHelpers(files)
	rules.CheckDeprecatedUses(files)

	for _, source := range files {
		rules.InspectFile(source)
	}

	slices.SortStableFunc(report.Findings, func(left, right facts.Finding) int {
		return strings.Compare(left.File+left.Rule, right.File+right.Rule)
	})

	return report, nil
}
