import { posix } from "node:path";
import { record } from "./record";

export interface Intent {
	why: string;
	api?: string[];
}

function parseIntent(value: unknown): Intent | undefined {
	if (
		!record(value) ||
		Object.keys(value).some((key) => key !== "api" && key !== "why")
	) {
		return;
	}

	const { api, why } = value;

	if (typeof why !== "string" || !why.trim()) {
		return;
	}

	if (api === undefined) {
		return { why: why.trim() };
	}

	if (
		!Array.isArray(api) ||
		!api.every(
			(name) =>
				typeof name === "string" && name.trim() === name && name.length > 0,
		) ||
		new Set(api).size !== api.length
	) {
		return;
	}

	return { why: why.trim(), api };
}

export function intents(value: unknown) {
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
				`modules.boundaries の ${path} には空でない why と、必要な場合だけ重複のない関数名の配列 api を指定してください。`,
			);
		}

		result.set(directory, intent);
	}

	return result;
}
