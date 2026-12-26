import type { Block, Node, Statement } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import type { Fact } from "../../../../../../tooling/policies/subject";
import type { FileIndex } from "../../references/indexFile";
import { location } from "../../references/location";
import { action } from "./action";
import { framework } from "./framework";

function testBody(block: Block, checker: Checker): boolean {
	const fn = block.parent;

	if (is.isTryStatement(fn)) {
		return (
			fn.tryBlock === block &&
			is.isBlock(fn.parent) &&
			testBody(fn.parent, checker)
		);
	}

	if (!is.isArrowFunction(fn) && !is.isFunctionExpression(fn)) {
		return false;
	}

	const call = fn.parent;

	if (!is.isCallExpression(call)) {
		return false;
	}

	const target = call.expression;
	const callee =
		is.isCallExpression(target) &&
		is.isPropertyAccessExpression(target.expression) &&
		target.expression.name.text === "each"
			? target.expression.expression
			: target;
	const name = framework(callee, checker);

	return name === "test" || name === "it";
}

function actualValue(node: Node, checker: Checker): Node | undefined {
	if (
		is.isExpressionStatement(node) ||
		is.isAwaitExpression(node) ||
		is.isPropertyAccessExpression(node)
	) {
		return actualValue(node.expression, checker);
	}

	if (!is.isCallExpression(node)) {
		return;
	}

	if (framework(node.expression, checker) === "expect") {
		return node.arguments[0];
	}

	return actualValue(node.expression, checker);
}

type Phase = "arrange" | "act" | "verify";

function classify(block: Block, checker: Checker) {
	const phases = new Map<Statement, Phase>();

	for (const stmt of block.statements) {
		const actual = actualValue(stmt, checker);

		if (!actual) {
			continue;
		}

		phases.set(stmt, "verify");
		const origin = action(actual, { checker, block });

		if (origin) {
			phases.set(origin, "act");
		}
	}

	return phases;
}

function gaps(block: Block, checker: Checker) {
	const source = block.getSourceFile();
	const phases = classify(block, checker);
	const gaps: Fact[] = [];

	for (const [index, current] of block.statements.entries()) {
		const previous = block.statements[index - 1];
		const after = phases.get(current);

		if (!previous || !after) {
			continue;
		}

		const before = phases.get(previous) ?? "arrange";
		const gap = source.text.slice(previous.end, current.getStart());

		if (!/^[ \t]*\r?\n[ \t]*$/.test(gap)) {
			continue;
		}

		const line = source.getLineAndCharacterOfPosition(current.getStart()).line;
		gaps.push({
			file: location(current),
			subject: {
				kind: "testGap",
				before,
				after,
				confirmed: true,
				missing: true,
				reason: "テストの処理段階が変わります。",
			},
			insert: line + 1,
		});
	}

	return gaps;
}

export function phases({
	nodes,
	checker,
}: Pick<FileIndex, "nodes" | "checker">) {
	return nodes.flatMap((node) =>
		is.isBlock(node) && testBody(node, checker) ? gaps(node, checker) : [],
	);
}
