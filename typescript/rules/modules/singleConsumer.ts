import * as is from "typescript/ast/is";
import type { Module } from "../../engines/compiler/graph/build";
import { generated } from "../../engines/compiler/graph/generated";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { owner } from "../../engines/compiler/modules/owner";

const maxLines = 20;
const mergedLimit = 200;
const maxStatements = 3;

function small(item: Pick<Module, "index">) {
	const { source, nodes } = item.index;

	if (
		source.getLineStarts().length > maxLines ||
		source.statements.length !== 1
	) {
		return false;
	}

	const declaration = source.statements[0];

	if (
		!is.isFunctionDeclaration(declaration) ||
		!declaration.name ||
		!declaration.body
	) {
		return false;
	}

	if (
		!is.isBlock(declaration.body) ||
		declaration.body.statements.length > maxStatements
	) {
		return false;
	}

	return (
		!/^(?:[A-Z]|use[A-Z0-9])/.test(declaration.name.text) &&
		!nodes.some((node) => is.isCallExpression(node) || is.isNewExpression(node))
	);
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

export function singleConsumer(graph: Graph) {
	return [...users(graph)].flatMap(([file, consumers]) => {
		if (
			consumers.size !== 1 ||
			generated(file) ||
			graph.roots.production.has(file) ||
			graph.tests.references.has(file)
		) {
			return [];
		}

		const [consumer] = consumers;
		const source = graph.modules.get(file);
		const target = graph.modules.get(consumer);
		const groups = graph.project.groups;
		const boundary = owner(groups, file);

		if (!source || !target || !small(source) || consumer === file) {
			return [];
		}

		if (
			(groups.length && boundary.public) ||
			boundary.name !== owner(groups, consumer).name
		) {
			return [];
		}

		const lines =
			source.index.source.getLineStarts().length +
			target.index.source.getLineStarts().length;

		if (lines > mergedLimit) {
			return [];
		}

		return [
			{
				file,
				rule: "modules/singleConsumer",
				message: `小さな関数を利用元 ${consumer} にまとめられます。`,
			},
		];
	});
}
