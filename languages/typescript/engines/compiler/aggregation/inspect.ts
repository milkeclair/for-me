import type { CallExpression, Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import type {
	Aggregation,
	GenerationPath,
} from "../../../../../tooling/policies/inventory";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";
import { unwrap } from "../references/unwrap";
import { constructed } from "./construction";
import { elements } from "./elements";
import { local } from "./locals";
import { type Mode, producer } from "./producer";

type Context = Pick<FileIndex, "checker" | "uses">;

function identity(call: CallExpression, checker: Checker) {
	const [callback] = call.arguments;

	if (
		call.arguments.length !== 1 ||
		!is.isArrowFunction(callback) ||
		callback.parameters.length !== 1 ||
		!is.isIdentifier(callback.body)
	) {
		return false;
	}

	return (
		checker.getSymbolAtLocation(callback.body) ===
		checker.getSymbolAtLocation(callback.parameters[0].name)
	);
}

type Visit = (node: Node, mode: Mode) => boolean;

function methodCall(
	call: CallExpression,
	{ checker, visit }: { checker: Checker; visit: Visit },
) {
	const method = call.expression;

	if (
		!is.isPropertyAccessExpression(method) ||
		!checker.isArrayType(checker.getTypeAtLocation(method.expression))
	) {
		return;
	}

	if (method.name.text === "map") {
		return identity(call, checker) && visit(method.expression, "array");
	}

	if (method.name.text === "concat") {
		return (
			visit(method.expression, "array") &&
			call.arguments.every((item) =>
				visit(
					item,
					checker.isArrayType(checker.getTypeAtLocation(item))
						? "array"
						: "item",
				),
			)
		);
	}
}

interface Traversal {
	checker: Checker;
	visit: Visit;
	report: GenerationPath;
	add: ReturnType<typeof producer>;
}

function resolveItem(node: Node, ctx: Traversal) {
	if (is.isSpreadElement(node)) {
		return ctx.visit(node.expression, "array");
	}

	if (is.isObjectLiteralExpression(node)) {
		if (constructed(node, ctx.checker)) {
			ctx.report.constructed++;
		}

		return true;
	}

	return is.isCallExpression(node) && ctx.add(node, "item");
}

function resolveArray(node: Node, ctx: Traversal) {
	if (is.isArrayLiteralExpression(node)) {
		return node.elements.every((item) => ctx.visit(item, "item"));
	}

	if (!is.isCallExpression(node)) {
		return false;
	}

	return methodCall(node, ctx) ?? ctx.add(node, "array");
}

function trace(expression: Node, { checker, uses }: Context): Aggregation {
	const report: GenerationPath = {
		types: [],
		sources: [],
		constructed: 0,
	};
	const visiting = new Set<Node>();
	const context = {
		block: expression.parent.parent,
		end: expression.parent.getStart(),
		uses,
	};
	const ctx: Traversal = {
		checker,
		visit,
		report,
		add: producer(checker, report),
	};

	function visit(input: Node, mode: Mode): boolean {
		const node = unwrap(input);

		if (visiting.has(node)) {
			return false;
		}

		visiting.add(node);
		const known = walk(node, mode);
		visiting.delete(node);

		return known;
	}

	function walk(node: Node, mode: Mode): boolean {
		const decl = local(node, checker);

		if (decl?.initializer) {
			const appended = elements(decl, context);

			return (
				!!appended &&
				visit(decl.initializer, mode) &&
				appended.every((item) => visit(item, "item"))
			);
		}

		return mode === "array" ? resolveArray(node, ctx) : resolveItem(node, ctx);
	}

	if (!visit(expression, "array")) {
		report.reason = "生成元を追跡できません。";
	}

	return { location: location(expression), paths: [report] };
}

function returned(node: Node) {
	if (is.isReturnStatement(node)) {
		return node.expression;
	}

	if (is.isArrowFunction(node)) {
		return node.body;
	}
}

export function aggregations(
	index: Pick<FileIndex, "nodes" | "checker" | "uses">,
) {
	const results: Aggregation[] = [];

	for (const node of index.nodes) {
		const expression = returned(node);

		if (
			expression &&
			!is.isBlock(expression) &&
			index.checker.isArrayType(index.checker.getTypeAtLocation(expression))
		) {
			results.push(trace(expression, index));
		}
	}

	return results;
}
