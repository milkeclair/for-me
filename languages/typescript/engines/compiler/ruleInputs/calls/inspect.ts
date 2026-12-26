import type { SignatureDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Fact } from "../../../../../../tooling/policies/subject";
import { callbacks } from "../../references/callbacks";
import type { FileIndex } from "../../references/indexFile";
import { location } from "../../references/location";
import { signature } from "./signature";
import { wrapper } from "./wrapper";

const implementation = (node: SignatureDeclaration, index: FileIndex) => {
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
};

export const calls = (index: FileIndex) => {
	const external = new Set(callbacks(index));
	const facts: Fact[] = [];

	for (const node of index.nodes) {
		if (is.isCallExpression(node) && node.arguments.some(is.isBooleanLiteral)) {
			facts.push({
				file: location(node),
				subject: {
					kind: "call",
					arguments: node.arguments.length,
					boolean: true,
				},
			});
		}

		if (!is.isFunctionLike(node) || is.isJSDocSignature(node)) {
			continue;
		}

		const file = location(node);
		const parameters = node.parameters.filter(
			(param) => param.name.getText() !== "this",
		).length;

		facts.push({
			file,
			subject: {
				kind: "function",
				key: `${file}#0`,
				parameters,
				hasFixedParameters: external.has(file),
				...implementation(node, index),
			},
		});
	}

	return facts;
};
