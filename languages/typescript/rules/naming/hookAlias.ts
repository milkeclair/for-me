import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import { location } from "../../engines/compiler/references/location";
import { namedFunction } from "../../engines/compiler/references/namedFunction";

const hook = /^use(?:[A-Z0-9]|$)/;

const original = (node: Node, checker: Checker) => {
	if (is.isImportSpecifier(node) && !is.isTypeOnlyImportDeclaration(node)) {
		return node.propertyName?.text;
	}

	if (
		is.isImportClause(node) &&
		node.name &&
		!is.isTypeOnlyImportDeclaration(node)
	) {
		const alias = checker.getSymbolAtLocation(node.name);
		const value =
			alias && checker.getAliasedSymbol(alias).valueDeclaration?.resolve();

		return namedFunction(value)?.name.text;
	}

	if (is.isBindingElement(node)) {
		return node.propertyName?.getText();
	}

	if (is.isVariableDeclaration(node) && node.initializer) {
		const value = node.initializer;

		if (is.isPropertyAccessExpression(value)) {
			return value.name.getText();
		}

		if (is.isIdentifier(value)) {
			return value.text;
		}
	}
};

export const hookAlias = (graph: Pick<Graph, "modules">) => {
	return authored(graph).flatMap(({ nodes, checker }) =>
		nodes.flatMap((node) => {
			const name = original(node, checker);

			if (!name || !hook.test(name) || !("name" in node) || !node.name) {
				return [];
			}

			const target = node.name;

			if (
				typeof target !== "object" ||
				!("text" in target) ||
				typeof target.text !== "string" ||
				hook.test(target.text)
			) {
				return [];
			}

			return [
				{
					file: location(node),
					rule: "naming/hookAlias",
					message: `${name} の別名も use で始まる Hook 名にしてください。`,
				},
			];
		}),
	);
};
