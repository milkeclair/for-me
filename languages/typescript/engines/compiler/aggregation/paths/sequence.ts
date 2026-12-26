import type { Node } from "typescript/ast";
import type { GenerationPath } from "../../../../../../tooling/policies/inventory";

import { alternatives } from "./alternatives";
import { empty } from "./empty";

export type Paths = GenerationPath[];
export type Visit = (node: Node, mode: "array" | "item") => Paths;

const inspected = (path: Pick<GenerationPath, "known" | "reason">) => {
	return path.known?.construction ?? !path.reason;
};

const combine = (
	left: GenerationPath,
	right: GenerationPath,
): GenerationPath => {
	const reason = left.reason ?? right.reason;
	const construction = inspected(left) && inspected(right);

	return {
		known: reason ? { construction, sources: false, types: false } : undefined,
		sources: [...new Set([...left.sources, ...right.sources])].sort(),
		types: [...new Set([...left.types, ...right.types])].sort(),
		constructed: left.constructed + right.constructed,
		reason,
	};
};

const product = (previous: Paths, current: Paths) => {
	return alternatives(
		previous.flatMap((left) => current.map((right) => combine(left, right))),
	);
};

export const sequence = (steps: Paths[]): Paths => {
	return steps.reduce<Paths>(product, [empty()]);
};
