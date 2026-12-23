import type { Graph } from "../../engines/compiler/graph/inspect";
import { cycles } from "../../engines/compiler/modules/cycles";

function scan(
	{
		modules,
		roots,
	}: Pick<Graph, "modules"> & {
		roots: Pick<Graph["roots"], "tests" | "helpers">;
	},
	scope: "test" | "app",
) {
	const links = new Map<string, Map<string, string>>();

	for (const [file, { edges }] of modules) {
		if (
			(scope === "test") !==
			(roots.tests.has(file) || roots.helpers.has(file))
		) {
			continue;
		}

		const targets = new Map(
			edges
				.filter((edge) => !edge.typeOnly && modules.has(edge.target))
				.map((edge) => [edge.target, file]),
		);
		links.set(file, targets);
	}

	return cycles(links);
}

export function noCycle(graph: Graph) {
	return [...scan(graph, "app"), ...scan(graph, "test")];
}
