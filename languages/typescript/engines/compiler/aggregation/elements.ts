import type { Node, VariableDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "../references/indexFile";
import { alternatives } from "./alternatives";
import { empty } from "./empty";
import { type Paths, sequence, type Visit } from "./paths";
import { unknown } from "./unknown";

interface Context {
	uses: FileIndex["uses"];
	end: number;
	visit: Visit;
}

function addition(use: Node, visit: Visit) {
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
}

function branches(block: Node, writes: Map<Node, Paths>): Paths {
	const relevant = (node: Node) =>
		[...writes.keys()].some(
			(use) => use.getStart() >= node.getStart() && use.end <= node.end,
		);

	function inspect(node: Node): Paths {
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
	}

	return inspect(block);
}

export function elements(decl: VariableDeclaration, ctx: Context): Paths {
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

		if (
			is.isPropertyAccessExpression(access) &&
			access.name.text === "length" &&
			is.isIfStatement(access.parent)
		) {
			continue;
		}

		const added = addition(use, ctx.visit);

		if (!added) {
			return unknown("配列が外部に渡されたか、追記以外の変更があります。");
		}

		writes.set(access.parent.parent, added);
	}

	return writes.size ? sequence([initial, branches(block, writes)]) : initial;
}
