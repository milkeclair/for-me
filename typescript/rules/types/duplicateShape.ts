import type { Finding } from "../../diagnostic";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import { location } from "../../engines/compiler/references/location";
import { shapes } from "../../engines/compiler/types/shapes";

export function duplicateShape(graph: Pick<Graph, "modules">) {
	const findings: Finding[] = [];

	for (const index of authored(graph)) {
		const first = new Map<string, string>();

		for (const { node, fields } of shapes(index)) {
			const key = JSON.stringify([...fields].sort());
			const original = first.get(key);

			if (original) {
				findings.push({
					file: location(node),
					rule: "types/duplicateShape",
					message: `${node.name.text} は ${original} と同じプロパティを定義しています。`,
				});
			} else {
				first.set(key, node.name.text);
			}
		}
	}

	return findings;
}
