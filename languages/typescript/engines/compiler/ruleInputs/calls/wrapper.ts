import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { functions } from "../../references/functions";
import type { FileIndex } from "../../references/indexFile";
import { namedFunction } from "../../references/namedFunction";

type Callable = ReturnType<typeof functions>[number];

const returned = (node: Node) => {
	if (!is.isBlock(node)) {
		return node;
	}

	const [only] = node.statements;

	if (node.statements.length === 1 && is.isReturnStatement(only)) {
		return only.expression;
	}
};

const binding = (fn: Callable) => {
	if (is.isFunctionDeclaration(fn)) {
		return fn.name;
	}

	if (is.isVariableDeclaration(fn.parent) && is.isIdentifier(fn.parent.name)) {
		return fn.parent.name;
	}
};

const delegates = (
	fn: Callable,
	index: Pick<FileIndex, "checker" | "uses">,
) => {
	const call = fn.body && returned(fn.body);

	if (
		!call ||
		!is.isCallExpression(call) ||
		!is.isIdentifier(call.expression) ||
		call.questionDotToken ||
		call.typeArguments
	) {
		return false;
	}

	if (fn.parameters.length !== call.arguments.length) {
		return false;
	}

	const target = index.checker
		.getSymbolAtLocation(call.expression)
		?.valueDeclaration?.resolve();

	const resolved = namedFunction(target);

	if (!resolved || resolved.fn === fn) {
		return false;
	}

	return fn.parameters.every(
		(param, position) =>
			!param.initializer &&
			!param.dotDotDotToken &&
			is.isIdentifier(param.name) &&
			index.uses(param.name).some((ref) => ref === call.arguments[position]),
	);
};

export const wrapper = (fn: Callable, index: FileIndex) => {
	const name = binding(fn);

	if (!name || /^(?:[A-Z]|use[A-Z0-9])/.test(name.text) || fn.typeParameters) {
		return false;
	}

	const owner = is.isFunctionDeclaration(fn) ? fn : fn.parent.parent.parent;

	if (
		owner.getModifiers()?.length ||
		fn.getModifiers()?.length ||
		fn.type ||
		("asteriskToken" in fn && fn.asteriskToken)
	) {
		return false;
	}

	const uses = index.uses(name);

	return (
		uses.length > 0 &&
		uses.every(
			(ref) => is.isCallExpression(ref.parent) && ref.parent.expression === ref,
		) &&
		delegates(fn, index)
	);
};
