import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import { location } from "../references/location";

// 同じ式の結果を組み立てる参照を束ねる。分岐の両側は別の結果になる。
export const flow = (node: Node): string => {
	const parent = node.parent;

	if (!parent || is.isSourceFile(parent) || is.isBlock(parent)) {
		return "";
	}

	if (
		is.isConditionalExpression(parent) ||
		is.isArrowFunction(parent) ||
		is.isReturnStatement(parent)
	) {
		return location(node);
	}

	if (is.isVariableDeclaration(parent)) {
		return location(parent.name);
	}

	return flow(parent);
};
