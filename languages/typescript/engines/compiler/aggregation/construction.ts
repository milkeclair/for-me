import type { Node, ObjectLiteralExpression } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import { original } from "../references/original";
import { local } from "./locals";

export const constructed = (
	item: ObjectLiteralExpression,
	checker: Checker,
) => {
	const seen = new Set<Node>();

	const computes = (node: Node | undefined): boolean => {
		if (!node || seen.has(node) || is.isFunctionLike(node)) {
			return false;
		}

		seen.add(node);
		const decl = local(node, checker);

		if (decl && computes(decl.initializer)) {
			return true;
		}

		if (is.isCallExpression(node)) {
			const callee = original(
				checker,
				checker.getSymbolAtLocation(node.expression),
			);
			const file = callee?.valueDeclaration?.path;

			if (file && !String(file).includes("node_modules/")) {
				return true;
			}
		}

		return node.forEachChild((child) => computes(child) || undefined) ?? false;
	};

	return item.properties.some((prop) => {
		if (is.isPropertyAssignment(prop)) {
			return computes(prop.initializer);
		}

		if (!is.isShorthandPropertyAssignment(prop)) {
			return false;
		}

		const decl = checker
			.getShorthandAssignmentValueSymbol(prop)
			?.valueDeclaration?.resolve();

		return (
			!!decl &&
			is.isVariableDeclaration(decl) &&
			decl.parent.getText().startsWith("const ") &&
			computes(decl.initializer)
		);
	});
};
