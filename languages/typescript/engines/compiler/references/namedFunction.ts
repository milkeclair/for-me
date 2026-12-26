import { type Node, NodeFlags } from "typescript/ast";
import * as is from "typescript/ast/is";
import { unwrap } from "./unwrap";

export const namedFunction = (decl: Node | undefined) => {
	if (!decl) {
		return;
	}

	if (is.isFunctionDeclaration(decl) && decl.name) {
		return { name: decl.name, fn: decl };
	}

	if (
		!is.isVariableDeclaration(decl) ||
		!decl.initializer ||
		!is.isIdentifier(decl.name) ||
		!(decl.parent.flags & NodeFlags.Const)
	) {
		return;
	}

	const value = unwrap(decl.initializer);

	if (is.isArrowFunction(value)) {
		return { name: decl.name, fn: value };
	}
};
