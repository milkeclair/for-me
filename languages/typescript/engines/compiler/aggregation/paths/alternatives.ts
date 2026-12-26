import type { GenerationPath } from "../../../../../../tooling/policies/inventory";
import type { Paths } from "./sequence";
import { unknown } from "./unknown";

const maxPaths = 64;

export const alternatives = (paths: Paths): Paths => {
	const unique = new Map<string, GenerationPath>();

	for (const path of paths) {
		unique.set(JSON.stringify(path), path);

		if (unique.size > maxPaths) {
			return unknown("分岐の組み合わせが多すぎます。");
		}
	}

	return [...unique.values()];
};
