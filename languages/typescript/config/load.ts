import { generated } from "../../../tooling/config/generated";
import { type Intent, intents } from "../../../tooling/config/intent";
import { type Level, levels } from "../../../tooling/config/levels";
import { paths } from "../../../tooling/config/paths";
import { record } from "../../../tooling/config/record";
import {
	type Separation,
	separations,
} from "../../../tooling/config/separations";
import { type Engine, read } from "./read";
import { typescriptRules } from "./rules";

interface ProjectPaths {
	entries: string[];
	testEntries: string[];
	publicEntries: string[];
	moduleExports: string[];
	generated: string[];
}

export interface Settings {
	engines?: Engine[];
	project: string;
	roots: ProjectPaths;
	modules: {
		separations: Separation[];
		groups: string[];
		intents: Map<string, Intent>;
	};
	levels: Map<string, Level>;
}

export const load = (): Settings => {
	const { section, engines } = read();
	const { project = "tsconfig.json", entries = [], rules = {} } = section;

	if (
		typeof project !== "string" ||
		!Array.isArray(entries) ||
		!entries.every((entry) => typeof entry === "string")
	) {
		throw Error("project はパス、entries はパスの配列で指定してください。");
	}

	const { modules = {}, testEntries, publicEntries } = section;

	if (!record(modules)) {
		throw Error("modules はオブジェクトで指定してください。");
	}

	return {
		engines,
		project,
		levels: levels(rules, typescriptRules()),
		roots: {
			generated: generated(section.generated),
			entries,
			testEntries: paths(testEntries),
			publicEntries: paths(publicEntries),
			moduleExports: paths(modules.public),
		},
		modules: {
			groups: paths(modules.groups),
			intents: intents(modules.boundaries),
			separations: separations(["."], modules.separations).get(".") ?? [],
		},
	};
};
