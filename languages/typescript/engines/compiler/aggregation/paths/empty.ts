import type { GenerationPath } from "../../../../../../tooling/policies/inventory";

export function empty(): GenerationPath {
	return { sources: [], types: [], constructed: 0 };
}
