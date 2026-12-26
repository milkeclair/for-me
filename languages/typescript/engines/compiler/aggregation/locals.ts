import type { Node, VariableDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";

export const local = (
	node: Node,
	checker: Checker,
): VariableDeclaration | undefined => {
	if (!is.isIdentifier(node)) {
		return;
	}

	const decl = checker.getSymbolAtLocation(node)?.valueDeclaration?.resolve();

	if (
		!decl ||
		!is.isVariableDeclaration(decl) ||
		!decl.initializer ||
		!is.isIdentifier(decl.name)
	) {
		return;
	}

	if (
		decl.getSourceFile() === node.getSourceFile() &&
		decl.parent.getText().startsWith("const ")
	) {
		return decl;
	}
};
