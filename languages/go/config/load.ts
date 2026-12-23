import { generated } from "../../../config/generated";
import { levels } from "../../../config/levels";
import { paths } from "../../../config/paths";
import { record } from "../../../config/record";
import { sectionFor } from "../../../config/section";
import { catalog } from "../../../policies/catalog";
import { projectIntents } from "./projects";

export type Engine = "analyzer" | "golangci-lint";
const names = [
	...catalog.go,
	"deprecated/api",
	"comments/noSuppression",
	"functions/returnCount",
	"types/redundantAlias",
	"types/duplicateShape",
	"functions/nesting",
	"dependencies/tidy",
];

function selected(value: unknown): Engine[] {
	if (
		!Array.isArray(value) ||
		!value.length ||
		!value.every((item) => item === "golangci-lint" || item === "analyzer")
	) {
		throw Error(
			"go.engines には golangci-lint または analyzer を配列で指定してください。",
		);
	}

	return [...new Set(value)];
}

export function load() {
	const { section, config } = sectionFor("go");
	const {
		modules = {},
		projects = ["."],
		rules = {},
		engines = ["golangci-lint", "analyzer"],
	} = section;

	if (!record(modules) || !paths(projects).length) {
		throw Error("go.modules と go.projects の設定を確認してください。");
	}

	return {
		current: {
			section,
			config,
			intents: projectIntents(paths(projects), modules.boundaries),
		},
		engines: selected(engines),
		projects: paths(projects),
		levels: levels(rules, names),
		options: {
			generated: generated(section.generated),
			publicEntries: paths(section.publicEntries),
			groups: paths(modules.groups),
			moduleExports: paths(modules.public),
		},
	};
}
