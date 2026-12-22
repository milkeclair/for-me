import type { SignatureDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import { callbacks } from "../references/callbacks";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";
import { signature } from "./signature";
import { wrapper } from "./wrapper";

function implementation(node: SignatureDeclaration, index: FileIndex) {
	const declaration =
		is.isFunctionDeclaration(node) ||
		is.isMethodDeclaration(node) ||
		is.isFunctionExpression(node) ||
		is.isArrowFunction(node);
	const body = declaration ? node.body : undefined;
	const statements = body && is.isBlock(body) ? body.statements.length : 0;

	return {
		statements,
		wrapper: declaration && wrapper(node, index),
		signature: statements ? signature(node, index) : "",
	};
}

export function calls(index: FileIndex) {
	const external = new Set(callbacks(index));
	const facts = [];

	for (const node of index.nodes) {
		if (is.isCallExpression(node) && node.arguments.some(is.isBooleanLiteral)) {
			facts.push({
				kind: "call",
				file: location(node),
				count: node.arguments.length,
				boolean: true,
			});
		}

		if (!is.isFunctionLike(node) || is.isJSDocSignature(node)) {
			continue;
		}

		const file = location(node);
		const count = external.has(file)
			? 0
			: node.parameters.filter((param) => param.name.getText() !== "this")
					.length;

		facts.push({
			kind: "function",
			file,
			key: `${file}#0`,
			count,
			...implementation(node, index),
		});
	}

	return facts;
}
