import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Calls } from "../../../../../tooling/policies/inventory";
import { location } from "../references/location";
import { unwrap } from "../references/unwrap";

const routine = (node: Node) => {
	if (
		is.isMethodDeclaration(node) &&
		node.body &&
		is.isClassDeclaration(node.parent) &&
		is.isSourceFile(node.parent.parent)
	) {
		return {
			name: node.name,
			receiver: location(node.parent),
			visible: !(
				is.isPrivateIdentifier(node.name) ||
				node.modifiers?.some((modifier) => modifier.getText() === "private")
			),
		};
	}

	if (
		is.isFunctionDeclaration(node) &&
		node.body &&
		is.isSourceFile(node.parent)
	) {
		return { name: node.name ?? node, receiver: "" };
	}

	if (is.isExportAssignment(node)) {
		const value = unwrap(node.expression);

		if (is.isArrowFunction(value) || is.isFunctionExpression(value)) {
			return { name: node.expression, receiver: "", visible: true };
		}
	}

	if (
		is.isVariableDeclaration(node) &&
		node.initializer &&
		is.isIdentifier(node.name) &&
		is.isVariableStatement(node.parent.parent) &&
		is.isSourceFile(node.parent.parent.parent)
	) {
		const value = unwrap(node.initializer);

		if (is.isArrowFunction(value) || is.isFunctionExpression(value)) {
			return { name: node.name, receiver: "" };
		}
	}
};

export const routines = (
	nodes: Node[],
	outputs: Set<string>,
): Calls["nodes"] => {
	const results: Calls["nodes"] = [];

	for (const node of nodes) {
		const item = routine(node);

		if (!item) {
			continue;
		}

		const position = location(item.name);
		results.push({
			location: position,
			name:
				item.name === node || is.isExportAssignment(node)
					? "default"
					: item.name.getText(),
			receiver: item.receiver,
			visible: item.visible ?? outputs.has(position),
		});
	}

	return results;
};
