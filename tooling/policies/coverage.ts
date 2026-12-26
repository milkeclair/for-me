import { posix } from "node:path";
import type { Surface } from "./surface";

export interface Outcome {
	location: string;
	status: "valid" | "violation" | "unknown" | "excluded";
	reason?: string;
}

function measured(rule: string, sample: { unit: string; total: number }) {
	return { rule, ...sample, checked: sample.total, unknown: [] };
}

function returns(outcomes: Outcome[]) {
	const unknown = outcomes
		.filter((item) => item.status === "unknown")
		.map(({ location, reason }) => ({ location, reason }));
	const excluded = outcomes.filter((item) => item.status === "excluded").length;
	const total = outcomes.length;

	return {
		checked: total - unknown.length - excluded,
		unknown,
		excluded,
		outcomes,
	};
}

// 件数は各解析器が共通判定に渡した入力の単位で示す。
export function coverage(
	{ inventory, files }: Pick<Surface, "inventory" | "files">,
	outcomes: Outcome[],
) {
	if (!inventory) {
		return [];
	}

	const { slots } = inventory;
	const directories = new Set(
		inventory.files.map((file) => posix.dirname(file)),
	);
	const sample = { unit: "directory", total: directories.size };
	const links = [...files, ...inventory.scope.tests].reduce(
		(total, file) => total + file.links.length,
		0,
	);

	return [
		{
			rule: "functions/mixedAggregation",
			unit: "return",
			total: outcomes.length,
			...returns(outcomes),
		},
		measured("modules/directoryWidth", sample),
		measured("modules/repeatedPrefix", sample),
		measured("modules/mixedOwnership", sample),
		measured("modules/scatteredUse", {
			unit: "resolvedSlot",
			total: slots.length,
		}),
		measured("modules/exposedImplementation", {
			unit: "resolvedLink",
			total: links,
		}),
	];
}
