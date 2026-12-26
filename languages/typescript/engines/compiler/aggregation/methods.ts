import type { CallExpression, Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import { unwrap } from "../references/unwrap";
import { sequence, type Visit } from "./paths";
import { source } from "./producer";
import { unknown } from "./unknown";

interface Context {
	checker: Checker;
	visit: Visit;
}

function callbackBody(body: Node) {
	if (!is.isBlock(body)) {
		return body;
	}

	const last = body.statements.at(-1);

	if (
		last &&
		is.isReturnStatement(last) &&
		body.statements.slice(0, -1).every(is.isVariableStatement)
	) {
		return last.expression;
	}
}

function transform(call: CallExpression, ctx: Context) {
	const callback = call.arguments[0];
	const value = ctx.checker.getTypeAtLocation(call).getNumberIndexType();

	if (!callback) {
		return unknown("変換関数がありません。");
	}

	if (!is.isArrowFunction(callback) && !is.isFunctionExpression(callback)) {
		return source(callback, { checker: ctx.checker, value });
	}

	const body = callbackBody(callback.body);
	const first = callback.parameters[0];
	const method = call.expression;

	if (!body || !is.isPropertyAccessExpression(method)) {
		return unknown("変換関数の返却経路が複雑です。");
	}

	if (
		first &&
		is.isIdentifier(body) &&
		ctx.checker.getSymbolAtLocation(body) ===
			ctx.checker.getSymbolAtLocation(first.name)
	) {
		return ctx.visit(method.expression, "array");
	}

	return ctx.visit(
		body,
		ctx.checker.isArrayType(ctx.checker.getTypeAtLocation(body))
			? "array"
			: "item",
	);
}

function reduce(call: CallExpression, ctx: Context) {
	const [callback, initial] = call.arguments;

	if (
		!initial ||
		!callback ||
		!is.isArrowFunction(callback) ||
		!callback.parameters[0]
	) {
		return unknown("reduce の累積値を追跡できません。");
	}

	const body = unwrap(callback.body);
	const first = is.isArrayLiteralExpression(body)
		? body.elements[0]
		: undefined;

	if (
		!first ||
		!is.isSpreadElement(first) ||
		!is.isIdentifier(first.expression) ||
		!is.isArrayLiteralExpression(body) ||
		ctx.checker.getSymbolAtLocation(first.expression) !==
			ctx.checker.getSymbolAtLocation(callback.parameters[0].name)
	) {
		return unknown("reduce の累積値が単純な追記ではありません。");
	}

	return sequence([
		ctx.visit(initial, "array"),
		...body.elements.slice(1).map((item) => ctx.visit(item, "item")),
	]);
}

export function methodCall(call: CallExpression, ctx: Context) {
	const method = call.expression;

	if (
		!is.isPropertyAccessExpression(method) ||
		!ctx.checker.isArrayType(ctx.checker.getTypeAtLocation(method.expression))
	) {
		return;
	}

	const receiver = method.expression;

	switch (method.name.text) {
		case "map":
		case "flatMap":
			return transform(call, ctx);
		case "filter":
		case "sort":
		case "toSorted":
			return ctx.visit(receiver, "array");
		case "concat":
			return sequence(
				[receiver, ...call.arguments].map((item) =>
					ctx.visit(
						item,
						ctx.checker.isArrayType(ctx.checker.getTypeAtLocation(item))
							? "array"
							: "item",
					),
				),
			);
		case "reduce":
			return reduce(call, ctx);
		default:
			return unknown("未対応の配列操作です。");
	}
}
