import type { Inventory } from "../../../../../tooling/policies/inventory";
import { aggregations } from "../aggregation/inspect";
import type { Graph } from "../graph/inspect";
import type { runtimeFiles } from "./runtimeFiles";
import { slots } from "./slots";

export const inventory = (
	{ sources, reachable, tests }: ReturnType<typeof runtimeFiles>,
	roots: Pick<Graph["roots"], "production" | "visible" | "tests" | "helpers">,
): Inventory => {
	const all = [...sources, ...tests];
	const files = all.map(([file]) => file);
	const entries = new Set([...roots.production, ...roots.visible]);
	const result: Inventory = {
		files,
		scope: { roots: files.filter((file) => entries.has(file)), tests: [] },
		edges: [],
		slots: [],
		aggregates: [],
	};

	for (const [file, item] of all) {
		for (const { target, typeOnly } of item.edges) {
			result.edges.push({ source: file, target, runtime: !typeOnly });
		}

		if (
			reachable.has(file) ||
			roots.tests.has(file) ||
			roots.helpers.has(file)
		) {
			result.slots.push(...slots(item.index, file));
		}

		result.aggregates.push(...aggregations(item.index));
	}

	return result;
};
