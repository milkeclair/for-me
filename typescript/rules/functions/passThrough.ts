import type { Finding } from "../../diagnostic";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import { forwarding } from "../../engines/compiler/references/forwarding";

export function passThrough(graph: Pick<Graph, "modules">) {
	const edges = new Map(
		authored(graph).flatMap((index) => [...forwarding(index)]),
	);
	const findings: Finding[] = [];
	const incoming = new Set([...edges.values()].flat());

	function walk(key: string, path: string[]) {
		if (path.includes(key)) {
			return;
		}

		const next = edges.get(key);

		if (next) {
			for (const target of next) {
				walk(target, [...path, key]);
			}
		} else if (path.length >= 2) {
			findings.push({
				rule: "functions/passThrough",
				file: path[0].split("#")[0],
				message: `入力を使わず転送しています。 ${[...path, key].join(" → ")}`,
			});
		}
	}

	for (const key of edges.keys()) {
		if (!incoming.has(key)) {
			walk(key, []);
		}
	}

	return findings;
}
