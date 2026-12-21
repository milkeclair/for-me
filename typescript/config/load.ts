import { plugins } from "../../biome-manifest.json";
import { type Engine, read } from "./read";
import { record } from "./record";

type Level = "info" | "error" | "off";
export interface Settings {
	engines?: Engine[];
	project: string;
	entries: string[];
	levels: Map<string, Level>;
}

function levels(rules: unknown) {
	if (!record(rules)) {
		throw Error("typescript.rules はオブジェクトで指定してください。");
	}

	const names = new Set([
		"deprecated/api",
		"unused/files",
		"unused/exports",
		"unused/dependencies",
	]);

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

	return { engines, project, entries, levels: levels(rules) };
}
