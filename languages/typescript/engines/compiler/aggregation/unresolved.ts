import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker, Type } from "typescript/sync";
import { empty } from "./paths/empty";
import type { Paths } from "./paths/sequence";

const scope = (node: Node): Node => {
	if (is.isFunctionLike(node) || is.isSourceFile(node)) {
		return node;
	}

	return scope(node.parent);
};

// 生成元だけが不明な場合に限り、返却式を含む関数全体を独立に調べる。
const hasConstruction = (
	node: Node,
	context: { checker: Checker; element?: Type },
): boolean => {
	const { checker, element } = context;

	if (
		is.isObjectLiteralExpression(node) &&
		(!element ||
			checker.isTypeAssignableTo(checker.getTypeAtLocation(node), element))
	) {
		return true;
	}

	return (
		node.forEachChild(
			(child) => hasConstruction(child, context) || undefined,
		) ?? false
	);
};

export const unresolved = (
	reason: string,
	origin: { node: Node; checker: Checker },
): Paths => {
	const { node, checker } = origin;
	const expression =
		is.isCallExpression(node.parent) && node.parent.expression === node
			? node.parent
			: node;
	const type = checker.getNonNullableType(
		checker.getTypeAtLocation(expression),
	);
	const element = checker.isArrayType(type)
		? type.getNumberIndexType()
		: undefined;

	if (hasConstruction(scope(node), { checker, element })) {
		return [{ ...empty(), reason }];
	}

	return [
		{
			...empty(),
			reason,
			known: { construction: true, sources: false, types: false },
		},
	];
};
