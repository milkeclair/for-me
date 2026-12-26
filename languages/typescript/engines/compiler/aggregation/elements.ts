import type { Node, VariableDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "../references/indexFile";

interface Context {
	block?: Node;
	end: number;
	uses: FileIndex["uses"];
}

// 同じブロックに直書きされた push だけをたどる。別名や条件付き更新は確定しない。
export function elements(decl: VariableDeclaration, ctx: Context) {
	const { block, uses, end } = ctx;

	if (
		!block ||
		!is.isBlock(block) ||
		decl.parent.parent.parent !== block ||
		!is.isIdentifier(decl.name)
	) {
		return;
	}

	const values: Node[] = [];

	for (const use of uses(decl.name)) {
		if (use.getStart() >= end) {
			continue;
		}

		const access = use.parent;

		if (
			!is.isPropertyAccessExpression(access) ||
			access.expression !== use ||
			access.name.text !== "push"
		) {
			return;
		}

		const call = access.parent;

		if (
			!is.isCallExpression(call) ||
			!is.isExpressionStatement(call.parent) ||
			call.parent.parent !== block
		) {
			return;
		}

		values.push(...call.arguments);
	}

	return values;
}
