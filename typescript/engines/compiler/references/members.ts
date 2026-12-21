import type { BindingElement, Identifier, Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "./indexFile";

function fieldName(field: BindingElement) {
	const key = field.propertyName ?? field.name;

	return !field.dotDotDotToken &&
		key &&
		(is.isIdentifier(key) || is.isStringLiteral(key))
		? key.text
		: "*";
}

function keys(node: Node, index: FileIndex): string[] {
	if (is.isStringLiteral(node) || is.isNumericLiteral(node)) {
		return [node.text];
	}

	const type = index.checker.getTypeAtLocation(node);
	const names = index.checker.typeToString(type).split(" | ");

	return names.every((name) => /^"[\w$-]+"$/.test(name))
		? names.map((name) => name.slice(1, -1))
		: ["*"];
}

export function members(index: FileIndex, name: Identifier) {
	const seen = new Set<Node>();
	const result = new Set<string>();

	function collect(reference: Node) {
		const parent = reference.parent;

		if (is.isPropertyAccessExpression(parent)) {
			result.add(parent.name.getText());
		} else if (is.isQualifiedName(parent)) {
			result.add(parent.right.getText());
		} else if (
			is.isElementAccessExpression(parent) &&
			parent.expression === reference
		) {
			keys(parent.argumentExpression, index).forEach((key) => {
				result.add(key);
			});
		} else if (
			is.isVariableDeclaration(parent) &&
			parent.initializer === reference
		) {
			binding(parent.name);
		} else if (
			is.isParenthesizedExpression(parent) ||
			is.isNonNullExpression(parent)
		) {
			collect(parent);
		} else {
			result.add("*");
		}
	}

	function binding(node: Node) {
		if (is.isIdentifier(node)) {
			if (!seen.has(node)) {
				seen.add(node);
				index.uses(node).forEach(collect);
			}
		} else if (is.isObjectBindingPattern(node)) {
			for (const field of node.elements) {
				result.add(fieldName(field));
			}
		} else {
			result.add("*");
		}
	}

	binding(name);

	return [...result];
}
