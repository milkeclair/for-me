import type { GenerationPath } from "../../../../../../tooling/policies/inventory";

export const empty = (): GenerationPath => {
	return { sources: [], types: [], constructed: 0 };
};
