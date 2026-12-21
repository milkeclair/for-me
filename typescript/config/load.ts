import { plugins } from "../../biome-manifest.json";
import { checks } from "../engines/compiler/checks";
import { type Engine, read } from "./read";
import { record } from "./record";

type Level = "info" | "error" | "off";
export interface Settings {
	engines?: Engine[];
	project: string;
	roots: { entries: string[]; testEntries: string[]; publicEntries: string[] };
	groups: string[];
	levels: Map<string, Level>;
}

function levels(rules: unknown) {
	if (!record(rules)) {
		throw Error("typescript.rules はオブジェクトで指定してください。");
	}

	const names = new Set(["deprecated/api", ...Object.keys(checks)]);

	for (const group of plugins.rules) {
		for (const file of Object.values(group)) {
			names.add(file.replace("./typescript/rules/", "").replace(/\.ts$/, ""));
		}
	}

	const result = new Map<string, Level>();

	for (const [group, items] of Object.entries(rules)) {
		if (!record(items)) {
			throw Error(group);
		}

		for (const [rule, level] of Object.entries(items)) {
			const key = `${group}/${rule}`;

			if (
				!names.has(key) ||
				!(level === "info" || level === "error" || level === "off")
			) {
				throw Error(`不明なルールまたは重大度 ${key}`);
			}

			result.set(key, level);
		}
	}

	return result;
}

function paths(value: unknown) {
	if (value === undefined) {
		return [];
	}

	if (
		!Array.isArray(value) ||
		!value.every((item) => typeof item === "string" && item.length > 0)
	) {
		throw Error("パスの配列を指定してください。");
	}

	return value;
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
		levels: levels(rules),
		roots: {
			entries,
			testEntries: paths(testEntries),
			publicEntries: paths(publicEntries),
		},
		groups: paths(modules.groups),
	};
}
