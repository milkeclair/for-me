import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker, Type } from "typescript/sync";
import { original } from "../references/original";
import { unwrap } from "../references/unwrap";
import { empty } from "./paths/empty";
import { unresolved } from "./unresolved";

const origin = (checker: Checker, expression: Node) => {
	const seen = new Set<Node>();

	const follow = (node: Node): ReturnType<typeof original> => {
		if (seen.has(node)) {
			return;
		}

		seen.add(node);
		const symbol = original(checker, checker.getSymbolAtLocation(node));
		const decl = symbol?.valueDeclaration?.resolve();

		if (
			decl &&
			is.isVariableDeclaration(decl) &&
			decl.initializer &&
			decl.parent.getText().startsWith("const ")
		) {
			const source = unwrap(decl.initializer);

			if (is.isIdentifier(source) || is.isPropertyAccessExpression(source)) {
				return follow(source);
			}
		}

		return symbol;
	};

	return follow(unwrap(expression));
};

export const source = (
	node: Node,
	{ checker, value }: { checker: Checker; value: Type | undefined },
) => {
	const symbol = origin(checker, node);

	if (
		!symbol ||
		!value?.isObjectType() ||
		value.isTupleType() ||
		!value.getProperties().length
	) {
		return unresolved("生成関数の宣言または要素型が不明です。", {
			node,
			checker,
		});
	}

	return [
		{ ...empty(), sources: [String(symbol.id)], types: [String(value.id)] },
	];
};
