import { posix } from "node:path";
import { projectPath } from "./projectPath";
import { record } from "./record";

export interface Separation {
	left: string;
	right: string;
	why: string;
}

const folder = (value: unknown) => {
	if (typeof value !== "string" || !value.trim() || /[?*[\]{}:]/.test(value)) {
		throw Error("modules.separations にはディレクトリ名を指定してください。");
	}

	const name = posix.normalize(value.replaceAll("\\", "/")).replace(/\/$/, "");

	if (
		!name ||
		name === "." ||
		name === ".." ||
		name.startsWith("../") ||
		posix.isAbsolute(name)
	) {
		throw Error(
			"modules.separations はプロジェクト内の相対パスで指定してください。",
		);
	}

	return name;
};

const pair = (item: unknown) => {
	if (
		!record(item) ||
		Object.keys(item).some((key) => key !== "directories" && key !== "why") ||
		!Array.isArray(item.directories) ||
		item.directories.length !== 2 ||
		typeof item.why !== "string" ||
		!item.why.trim()
	) {
		throw Error(
			"modules.separations に2つの directories と空でない why が必要です。",
		);
	}

	const [first, second] = item.directories.map(folder).sort();

	if (first === second || posix.dirname(first) !== posix.dirname(second)) {
		throw Error(
			"modules.separations は異なる兄弟ディレクトリの組を指定してください。",
		);
	}

	return { first, second, why: item.why.trim() };
};

export const separations = (projects: string[], input: unknown) => {
	const result = new Map<string, Separation[]>();

	if (input === undefined) {
		return result;
	}

	if (!Array.isArray(input)) {
		throw Error("modules.separations は配列で指定してください。");
	}

	for (const item of input) {
		const { first, second, why } = pair(item);
		const { project, local: left } = projectPath(projects, first);
		const other = projectPath(projects, second);
		const pairs = result.get(project) ?? [];

		if (
			other.project !== project ||
			pairs.some(
				(pairing) => pairing.left === left && pairing.right === other.local,
			)
		) {
			throw Error(
				`modules.separations の重複またはプロジェクトの不一致です: ${first}, ${second}`,
			);
		}

		pairs.push({ left, right: other.local, why });
		result.set(project, pairs);
	}

	return result;
};
