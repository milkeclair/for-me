import type { Node } from "typescript/ast";
import type { GenerationPath } from "../../../../../../tooling/policies/inventory";

import { alternatives } from "./alternatives";
import { empty } from "./empty";

export type Paths = GenerationPath[];
export type Visit = (node: Node, mode: "array" | "item") => Paths;

function combine(left: GenerationPath, right: GenerationPath): GenerationPath {
	return {
		sources: [...new Set([...left.sources, ...right.sources])].sort(),
		types: [...new Set([...left.types, ...right.types])].sort(),
		constructed: left.constructed + right.constructed,
		reason: left.reason ?? right.reason,
	};
}

function product(previous: Paths, current: Paths) {
	return alternatives(
		previous.flatMap((left) => current.map((right) => combine(left, right))),
	);
}

export function sequence(steps: Paths[]): Paths {
	return steps.reduce<Paths>(product, [empty()]);
}
