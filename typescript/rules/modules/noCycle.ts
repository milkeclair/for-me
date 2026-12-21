import type { Graph } from "../../engines/compiler/graph/inspect";
import { cycles } from "../../engines/compiler/modules/cycles";
import { owner } from "../../engines/compiler/modules/owner";

function links() {
	const graph = new Map<string, Map<string, string>>();

	function connect({
		source,
		target,
		file,
	}: {
		source: string;
		target: string;
		file: string;
	}) {
		const edges = graph.get(source) ?? new Map();
		edges.set(target, file);
		graph.set(source, edges);
	}

	return { graph, connect };
}

function scan(
	graph: Pick<Graph, "modules" | "project" | "roots">,
	scope: "test" | "app",
) {
	const files = links();
	const groups = links();

	for (const [file, { edges }] of graph.modules) {
		if (
			(scope === "test") !==
			(graph.roots.tests.has(file) || graph.roots.helpers.has(file))
		) {
			continue;
		}

		const from = owner(graph.project.groups, file);

		for (const edge of edges) {
			if (edge.typeOnly || !graph.modules.has(edge.target)) {
				continue;
			}

			files.connect({ source: file, target: edge.target, file });
			const to = owner(graph.project.groups, edge.target);

			if (from.name !== to.name && from.name !== "." && to.name !== ".") {
				groups.connect({ source: from.name, target: to.name, file });
			}
		}
	}

	const fileCycles = cycles(files.graph);
	const affected = new Set(fileCycles.map((item) => item.file));

	return [
		...fileCycles,
		...cycles(groups.graph).filter((item) => !affected.has(item.file)),
	];
}

export function noCycle(graph: Pick<Graph, "modules" | "project" | "roots">) {
	return [...scan(graph, "app"), ...scan(graph, "test")];
}
