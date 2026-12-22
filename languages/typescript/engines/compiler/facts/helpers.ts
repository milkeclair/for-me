import * as is from "typescript/ast/is";
import type { Fact } from "../../../../../policies/subject";
import type { Module } from "../graph/build";
import type { Graph } from "../graph/inspect";
import { owner } from "../modules/owner";
import { lines } from "./lines";

function small(item: Pick<Module, "index">) {
	const { source, nodes } = item.index;

	if (source.statements.length !== 1) {
		return undefined;
	}

	const declaration = source.statements[0];

	if (
		!is.isFunctionDeclaration(declaration) ||
		!declaration.name ||
		!declaration.body
	) {
		return undefined;
	}

	if (!is.isBlock(declaration.body)) {
		return undefined;
	}

	return !/^(?:[A-Z]|use[A-Z0-9])/.test(declaration.name.text) &&
		!nodes.some((node) => is.isCallExpression(node) || is.isNewExpression(node))
		? declaration.body.statements.length
		: undefined;
}

function users(graph: Pick<Graph, "modules" | "production">) {
	const result = new Map<string, Set<string>>();

	for (const file of graph.production.reachable) {
		for (const { target } of graph.modules.get(file)?.edges ?? []) {
			const consumers = result.get(target) ?? new Set();
			consumers.add(file);
			result.set(target, consumers);
		}
	}

	return result;
}

export function helpers(graph: Graph) {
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
		const groups = graph.project.groups;
		const boundary = owner(groups, file);

		if (!source || !target || consumer === file) {
			return [];
		}

		if (
			(groups.length && boundary.public) ||
			boundary.name !== owner(groups, consumer).name
		) {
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
					lines: helperLines,
					merged,
					statements,
					consumers: consumers.size,
				},
			},
		];
	});
}
