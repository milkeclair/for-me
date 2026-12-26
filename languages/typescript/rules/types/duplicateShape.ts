import type { Finding } from "../../../../tooling/diagnostics/report";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import { location } from "../../engines/compiler/references/location";
import { shapes } from "../../engines/compiler/types/shapes";

export const duplicateShape = (graph: Pick<Graph, "modules">) => {
	const findings: Finding[] = [];

	for (const index of authored(graph)) {
		for (const { node, duplicates } of shapes(index)) {
			const [first] = duplicates;

			if (first !== node) {
				findings.push({
					file: location(node),
					rule: "types/duplicateShape",
					message: `${node.name.text} は ${first.name.text} と同じプロパティを定義しています。`,
				});
			}
		}
	}

	return findings;
};
