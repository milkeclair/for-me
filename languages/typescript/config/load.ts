import { plugins } from "../../../biome-manifest.json";
import { generated } from "../../../config/generated";
import { type Intent, intents } from "../../../config/intent";
import { type Level, levels } from "../../../config/levels";
import { paths } from "../../../config/paths";
import { record } from "../../../config/record";
import { checks } from "../checks";
import { type Engine, read } from "./read";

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
	modules: { groups: string[]; intents: Map<string, Intent> };
	levels: Map<string, Level>;
}

function names() {
	const names = new Set(["deprecated/api", ...Object.keys(checks)]);

	for (const group of plugins.rules) {
		for (const file of Object.values(group)) {
			names.add(
				file.replace("./languages/typescript/rules/", "").replace(/\.ts$/, ""),
			);
		}
	}

	return names;
}

export function load(): Settings {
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
		levels: levels(rules, names()),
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
		},
	};
}
