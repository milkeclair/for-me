import { posix } from "node:path";
import { record } from "./record";

export interface Intent {
	why: string;
	api?: string[];
	kind?: "group" | "unit";
	entry?: string[];
}

const names = (value: unknown): value is string[] => {
	return (
		Array.isArray(value) &&
		value.every(
			(name) =>
				typeof name === "string" && name.trim() === name && name.length > 0,
		) &&
		new Set(value).size === value.length
	);
};

const parseIntent = (value: unknown): Intent | undefined => {
	if (
		!record(value) ||
		Object.keys(value).some(
			(key) => !["why", "api", "entry", "kind"].includes(key),
		)
	) {
		return;
	}

	const { api, kind, why, entry } = value;

	if (typeof why !== "string" || !why.trim()) {
		return;
	}

	if (kind !== undefined && kind !== "unit" && kind !== "group") {
		return;
	}

	if (api !== undefined && !names(api)) {
		return;
	}

	if (entry !== undefined && (!names(entry) || !entry.length)) {
		return;
	}

	return { why: why.trim(), api, kind, entry };
};

export const intents = (value: unknown) => {
	const result = new Map<string, Intent>();

	if (value === undefined) {
		return result;
	}

	if (!record(value)) {
		throw Error(
			"modules.boundaries はディレクトリ名をキーにするオブジェクトです。",
		);
	}

	for (const [path, item] of Object.entries(value)) {
		const directory = posix
			.normalize(path.replaceAll("\\", "/"))
			.replace(/\/$/, "");
		const intent = parseIntent(item);

		if (
			!path.trim() ||
			!directory ||
			posix.isAbsolute(directory) ||
			directory === ".." ||
			directory.startsWith("../") ||
			result.has(directory)
		) {
			throw Error(`modules.boundaries のディレクトリ指定が不正です: ${path}`);
		}

		if (!intent) {
			throw Error(
				`modules.boundaries の ${path} には空でない why と、必要に応じて kind (group / unit)、重複のない宣言名の配列 api・entry を指定してください。`,
			);
		}

		result.set(directory, intent);
	}

	return result;
};
