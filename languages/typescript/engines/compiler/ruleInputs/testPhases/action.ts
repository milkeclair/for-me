import { relative } from "node:path";
import type { Block, Node, Statement } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import { original } from "../../references/original";

function declaration(node: Node, checker: Checker): Node | undefined {
	const symbol = checker.getSymbolAtLocation(node);
	const value = symbol?.valueDeclaration?.resolve();

	if (value && is.isBindingElement(value)) {
		return value.parent.parent;
	}

	return value;
}

function binding(
	node: Node,
	{ block, checker }: { block: Block; checker: Checker },
) {
	if (!is.isIdentifier(node)) {
		return;
	}

	const decl = declaration(node, checker);

	if (
		decl &&
		is.isVariableDeclaration(decl) &&
		decl.initializer &&
		decl.parent.parent.parent === block &&
		is.isVariableStatement(decl.parent.parent) &&
		decl.parent.getText().startsWith("const ")
	) {
		return { value: decl.initializer, statement: decl.parent.parent };
	}
}

function callSite(node: Node, checker: Checker) {
	const symbol = original(checker, checker.getSymbolAtLocation(node));
	const path = symbol?.valueDeclaration?.path;

	if (
		!path ||
		String(path).includes("node_modules/") ||
		/\.d\.[cm]?ts$/.test(String(path))
	) {
		return;
	}

	return /(^|\/)(__tests__|tests?)\/|\.(test|spec)\./.test(
		relative(process.cwd(), String(path)),
	)
		? "helper"
		: "product";
}

// 検証値を作った宣言だけをたどる。期待値やエラーメッセージの準備は含めない。
export function action(
	actual: Node,
	{ block, checker }: { block: Block; checker: Checker },
) {
	const inline = new Set<Node>();
	const products = new Set<Statement>();
	const helpers = new Set<Statement>();
	const visited = new Set<Node>();

	function record(node: Node, owner?: Statement) {
		const kind = callSite(node, checker);

		if (kind && !owner) {
			inline.add(node);
		}

		if (owner && kind === "product") {
			products.add(owner);
		}

		if (owner && kind === "helper") {
			helpers.add(owner);
		}
	}

	function trace(node: Node, owner?: Statement) {
		if (visited.has(node) || is.isFunctionLike(node)) {
			return;
		}

		visited.add(node);

		const local = binding(node, { block, checker });

		if (local) {
			trace(local.value, local.statement);
		}

		if (is.isCallExpression(node)) {
			record(node.expression, owner);
		}

		node.forEachChild((child) => trace(child, owner));
	}

	trace(actual);
	const choices = products.size ? products : helpers;

	return !inline.size && choices.size === 1 ? [...choices][0] : undefined;
}
