import { normalize } from "node:path";
import * as is from "typescript/ast/is";
import type { Fact } from "../../../../../../tooling/policies/subject";
import type { Module } from "../../graph/build";
import type { Graph } from "../../graph/inspect";
import { namedFunction } from "../../references/namedFunction";
import { lines } from "./lines";

const small = (item: Pick<Module, "index">) => {
	const { source, nodes } = item.index;
	const [statement] = source.statements;

	if (source.statements.length !== 1) {
		return;
	}

	const declarations = is.isVariableStatement(statement)
		? statement.declarationList.declarations
		: [statement];
	const target =
		declarations.length === 1 ? namedFunction(declarations[0]) : undefined;

	if (!target?.fn.body || /^(?:[A-Z]|use[A-Z0-9])/.test(target.name.text)) {
		return;
	}

	if (
		nodes.some((node) => is.isCallExpression(node) || is.isNewExpression(node))
	) {
		return;
	}

	const { body } = target.fn;

	return is.isBlock(body) ? body.statements.length : 1;
};

const users = (graph: Pick<Graph, "modules" | "production">) => {
	const result = new Map<string, Set<string>>();

	for (const file of graph.production.reachable) {
		for (const { target } of graph.modules.get(file)?.edges ?? []) {
			const consumers = result.get(target) ?? new Set();
			consumers.add(file);
			result.set(target, consumers);
		}
	}

	return result;
};

export const helpers = (graph: Graph) => {
	return [...users(graph)].flatMap<Fact>(([file, consumers]) => {
		if (
			graph.modules.get(file)?.isGenerated ||
			graph.roots.production.has(file) ||
			graph.roots.visible.has(file) ||
			graph.tests.references.has(file)
		) {
			return [];
		}

		const [consumer] = consumers;
		const source = graph.modules.get(file);
		const target = graph.modules.get(consumer);

		if (!source || !target || consumer === file) {
			return [];
		}

		const statements = small(source);

		if (statements === undefined) {
			return [];
		}

		const helperLines = lines(source.index.source);
		const merged = helperLines + lines(target.index.source);

		return [
			{
				file,
				subject: {
					kind: "helper",
					scope: {
						file,
						consumer,
						groups: graph.project.groups.map((group) =>
							normalize(group).replaceAll("\\", "/"),
						),
					},
					lines: helperLines,
					merged,
					statements,
					consumers: consumers.size,
				},
			},
		];
	});
};
