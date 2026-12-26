import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";

export const unwrap = (node: Node): Node => {
	if (
		is.isAsExpression(node) ||
		is.isSatisfiesExpression(node) ||
		is.isParenthesizedExpression(node)
	) {
		return unwrap(node.expression);
	}

	return node;
};
