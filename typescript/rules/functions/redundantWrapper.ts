import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import { functions } from "../../engines/compiler/references/functions";
import type { FileIndex } from "../../engines/compiler/references/indexFile";
import { location } from "../../engines/compiler/references/location";

type Callable = ReturnType<typeof functions>[number];

function returned(node: Node) {
	if (!is.isBlock(node)) {
		return node;
	}

	const [only] = node.statements;

	if (node.statements.length === 1 && is.isReturnStatement(only)) {
		return only.expression;
	}
}

function binding(fn: Callable) {
	if (is.isFunctionDeclaration(fn)) {
		return fn.name;
	}

	if (is.isVariableDeclaration(fn.parent) && is.isIdentifier(fn.parent.name)) {
		return fn.parent.name;
	}
}

function delegates(fn: Callable, index: FileIndex) {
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

	if (!target || !is.isFunctionDeclaration(target) || target === fn) {
		return false;
	}

	return fn.parameters.every(
		(param, position) =>
			!param.initializer &&
			!param.dotDotDotToken &&
			is.isIdentifier(param.name) &&
			index.uses(param.name).some((ref) => ref === call.arguments[position]),
	);
}

function candidate(index: FileIndex, fn: Callable) {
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
}

export function redundantWrapper(graph: Pick<Graph, "modules">) {
	return authored(graph).flatMap((index) =>
		functions(index)
			.filter((fn) => candidate(index, fn))
			.map((fn) => ({
				file: location(fn),
				rule: "functions/redundantWrapper",
				message:
					"同じ引数で委譲するだけの内部関数です。呼び出し先を直接使用してください。",
			})),
	);
}
