import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "./indexFile";

function literal({
	index,
	node,
	seen = new Set<Node>(),
}: {
	index: FileIndex;
	node: Node;
	seen?: Set<Node>;
}): Node | undefined {
	if (seen.has(node)) {
		return;
	}

	seen.add(node);

	if (is.isIdentifier(node)) {
		const declaration = index.checker
			.getSymbolAtLocation(node)
			?.valueDeclaration?.resolve();

		if (
			declaration &&
			is.isVariableDeclaration(declaration) &&
			declaration.initializer
		) {
			return literal({ index, node: declaration.initializer, seen });
		}
	}

	if (
		is.isAsExpression(node) ||
		is.isSatisfiesExpression(node) ||
		is.isParenthesizedExpression(node)
	) {
		return literal({ index, node: node.expression, seen });
	}

	return node;
}

export function objects(index: FileIndex) {
	const { checker, source } = index;
	const module = checker.getSymbolOfSourceFile(source.fileName);
	const exports = module ? checker.getExportsOfModule(module) : [];

	return exports.flatMap((symbol) => {
		const declaration = (
			symbol.valueDeclaration ?? symbol.declarations[0]
		)?.resolve();

		if (!declaration) {
			return [];
		}

		const value = is.isExportAssignment(declaration)
			? declaration.expression
			: undefined;
		const start = is.isVariableDeclaration(declaration)
			? declaration.initializer
			: value;
		const node = start && literal({ index, node: start });

		if (!node || !is.isObjectLiteralExpression(node)) {
			return [];
		}

		const fields = checker.getPropertiesOfType(checker.getTypeAtLocation(node));

		return [{ key: symbol.name, node, fields }];
	});
}
