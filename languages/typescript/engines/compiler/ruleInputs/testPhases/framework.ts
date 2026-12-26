import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";

const frameworks = new Set([
	"bun:test",
	"vitest",
	"@jest/globals",
	"node:test",
]);

export function framework(node: Node, checker: Checker) {
	if (!is.isIdentifier(node)) {
		return;
	}

	const declaration = checker
		.getSymbolAtLocation(node)
		?.declarations[0]?.resolve();

	if (!declaration || !is.isImportSpecifier(declaration)) {
		return;
	}

	const statement = declaration.parent.parent.parent;

	if (!is.isImportDeclaration(statement)) {
		return;
	}

	const module = statement.moduleSpecifier;

	if (is.isStringLiteral(module) && frameworks.has(module.text)) {
		return (declaration.propertyName ?? declaration.name).text;
	}
}
