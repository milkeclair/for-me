import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Type } from "typescript/sync";
import type { Graph } from "../graph/inspect";
import { authored } from "../references/authored";
import { functions } from "../references/functions";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";
import { localFields } from "../types/localFields";

interface Subject {
	node: Node;
	type: Type;
	kind: "model" | "input" | "output";
}

type Shape = { file: string; kind: string; role: string; count: number };

function inspect({ node, type, kind }: Subject): Shape[] {
	if (type.isUnionType()) {
		return type
			.getTypes()
			.flatMap((variant) => inspect({ node, type: variant, kind }));
	}

	return [
		{
			kind: "shape",
			file: location(node),
			role: kind,
			count: localFields(type).length,
		},
	];
}

function checkFile(index: FileIndex) {
	const findings: Shape[] = [];
	const { checker } = index;

	for (const node of index.nodes) {
		if (is.isInterfaceDeclaration(node) || is.isTypeAliasDeclaration(node)) {
			findings.push(
				...inspect({
					node,
					type: checker.getTypeAtLocation(node.name),
					kind: "model",
				}),
			);
		}
	}

	for (const fn of functions(index)) {
		for (const param of fn.parameters) {
			if (param.type) {
				findings.push(
					...inspect({
						node: param,
						type: checker.getTypeAtLocation(param),
						kind: "input",
					}),
				);
			}
		}

		const signature = checker.getSignatureFromDeclaration(fn);

		if (signature) {
			const type = checker.getReturnTypeOfSignature(signature);
			findings.push(...inspect({ node: fn, type, kind: "output" }));
		}
	}

	return findings;
}

export function shapes(graph: Pick<Graph, "modules">) {
	return authored(graph).flatMap(checkFile);
}
