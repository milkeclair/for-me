import type { Node, VariableDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "../references/indexFile";
import { alternatives } from "./paths/alternatives";
import { empty } from "./paths/empty";
import { type Paths, sequence, type Visit } from "./paths/sequence";
import { unknown } from "./paths/unknown";

interface Context {
	checker: FileIndex["checker"];
	uses: FileIndex["uses"];
	end: number;
	visit: Visit;
}

const addition = (use: Node, visit: Visit) => {
	const access = use.parent;

	if (!is.isPropertyAccessExpression(access) || access.expression !== use) {
		return;
	}

	const call = access.parent;

	if (!is.isCallExpression(call) || !is.isExpressionStatement(call.parent)) {
		return;
	}

	if (access.name.text === "sort") {
		return [empty()];
	}

	if (access.name.text === "push") {
		return sequence(call.arguments.map((item) => visit(item, "item")));
	}
};

const branches = (block: Node, writes: Map<Node, Paths>): Paths => {
	const relevant = (node: Node) =>
		[...writes.keys()].some(
			(use) => use.getStart() >= node.getStart() && use.end <= node.end,
		);

	const inspect = (node: Node): Paths => {
		if (!relevant(node)) {
			return [empty()];
		}

		if (is.isBlock(node)) {
			return sequence(node.statements.filter(relevant).map(inspect));
		}

		if (is.isIfStatement(node)) {
			return alternatives([
				...inspect(node.thenStatement),
				...(node.elseStatement ? inspect(node.elseStatement) : [empty()]),
			]);
		}

		if (
			is.isForOfStatement(node) ||
			is.isForStatement(node) ||
			is.isForInStatement(node) ||
			is.isWhileStatement(node)
		) {
			return inspect(node.statement);
		}

		if (is.isSwitchStatement(node)) {
			return alternatives(
				node.caseBlock.clauses.flatMap((clause) => {
					const last = clause.statements.at(-1);

					if (!last || !is.isBreakStatement(last)) {
						return unknown("switch の分岐が次の節に続きます。");
					}

					return sequence(clause.statements.map(inspect));
				}),
			);
		}

		return (
			writes.get(node) ??
			unknown("追加処理が別の関数または未対応の制御構造にあります。")
		);
	};

	return inspect(block);
};

const observed = (use: Node, checker: FileIndex["checker"]) => {
	const access = use.parent;

	if (is.isIfStatement(access) && access.expression === use) {
		return true;
	}

	if (is.isPropertyAccessExpression(access) && access.name.text === "length") {
		const test = access.parent;

		return (
			is.isIfStatement(test) ||
			(is.isPrefixUnaryExpression(test) && test.getText().startsWith("!"))
		);
	}

	if (
		is.isCallExpression(access) &&
		access.arguments[1] === use &&
		is.isPropertyAccessExpression(access.expression)
	) {
		const key = access.expression.name;
		const symbol = checker.getSymbolAtLocation(key);

		return (
			key.text === "set" &&
			symbol?.declarations.some((item) =>
				/lib\..*\.d\.ts$/.test(String(item.path)),
			)
		);
	}
};

export const elements = (decl: VariableDeclaration, ctx: Context): Paths => {
	const block = decl.parent.parent.parent;

	if (!decl.initializer || !is.isIdentifier(decl.name)) {
		return unknown("初期値が不明です。");
	}

	const initial = ctx.visit(decl.initializer, "array");
	const writes = new Map<Node, Paths>();

	for (const use of ctx.uses(decl.name)) {
		if (use.getStart() >= ctx.end) {
			continue;
		}

		const access = use.parent;

		if (observed(use, ctx.checker)) {
			continue;
		}

		const added = addition(use, ctx.visit);

		if (!added) {
			return unknown("配列が外部に渡されたか、追記以外の変更があります。");
		}

		writes.set(access.parent.parent, added);
	}

	return writes.size ? sequence([initial, branches(block, writes)]) : initial;
};
