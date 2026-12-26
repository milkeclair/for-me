import * as is from "typescript/ast/is";
import type { Finding } from "../../../../tooling/diagnostics/report";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import type { FileIndex } from "../../engines/compiler/references/indexFile";
import { location } from "../../engines/compiler/references/location";
import { shapes } from "../../engines/compiler/types/shapes";

const transfers = ({
	nodes,
	checker,
}: Pick<FileIndex, "nodes" | "checker">) => {
	const pairs = new Set<string>();

	for (const node of nodes) {
		if (!is.isCallExpression(node)) {
			continue;
		}

		for (const argument of node.arguments) {
			if (!is.isIdentifier(argument)) {
				continue;
			}

			const target = checker.getContextualType(argument);

			if (target) {
				const source = checker.getTypeAtLocation(argument);
				pairs.add(`${source.id}:${target.id}`);
			}
		}
	}

	return pairs;
};

export const overlappingShape = (graph: Pick<Graph, "modules">) => {
	const findings: Finding[] = [];

	for (const index of authored(graph)) {
		const candidates = shapes(index);

		if (candidates.length < 2) {
			continue;
		}

		const pairs = transfers(index);

		for (const { node, fields } of candidates) {
			const source = index.checker.getTypeAtLocation(node.name);
			const base = candidates.find((candidate) => {
				const delta = fields.size - candidate.fields.size;

				if (delta < 1 || delta > 2) {
					return false;
				}

				const target = index.checker.getTypeAtLocation(candidate.node.name);

				return (
					pairs.has(`${source.id}:${target.id}`) &&
					[...candidate.fields].every((field) => fields.has(field))
				);
			});

			if (base) {
				findings.push({
					file: location(node),
					rule: "types/overlappingShape",
					message: `${node.name.text} は ${base.node.name.text} の定義を再利用できます。`,
				});
			}
		}
	}

	return findings;
};
