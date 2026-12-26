import type { Statement } from "typescript/ast";
import * as is from "typescript/ast/is";

export const cases = (node: Statement) => {
	if (!is.isExpressionStatement(node)) {
		return;
	}

	const call = is.isAwaitExpression(node.expression)
		? node.expression.expression
		: node.expression;

	if (!is.isCallExpression(call)) {
		return;
	}

	const [title, callback] = call.arguments;

	if (
		!title ||
		!callback ||
		(!is.isStringLiteral(title) && !is.isNoSubstitutionTemplateLiteral(title))
	) {
		return;
	}

	if (is.isArrowFunction(callback) || is.isFunctionExpression(callback)) {
		return callback.body;
	}
};
