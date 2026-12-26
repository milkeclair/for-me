import { catalog } from "../policies/catalog";
import { record } from "./record";

export type Level = "info" | "off" | "error";

export const levels = (rules: unknown, keys: Iterable<string>) => {
	if (!record(rules)) {
		throw Error("rules はオブジェクトで指定してください。");
	}

	const names = new Set([...catalog.common, ...keys]);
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
};
