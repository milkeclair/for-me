import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Type } from "typescript/sync";
import type { Fact } from "../../../../../tooling/policies/subject";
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

const inspect = ({ node, type, kind }: Subject, outputs: string[]): Fact[] => {
	if (type.isUnionType()) {
		return type
			.getTypes()
			.flatMap((variant) => inspect({ node, type: variant, kind }, outputs));
	}

	return [
		{
			file: location(node),
			subject: {
				kind: "shape",
				role: kind,
				properties: localFields(type, outputs).length,
				unused: 0,
			},
		},
	];
};

const checkFile = (index: FileIndex) => {
	const findings: Fact[] = [];
	const { checker } = index;

	for (const node of index.nodes) {
		if (is.isInterfaceDeclaration(node) || is.isTypeAliasDeclaration(node)) {
			findings.push(
				...inspect(
					{
						node,
						type: checker.getTypeAtLocation(node.name),
						kind: "model",
					},
					index.outputs,
				),
			);
		}
	}

	for (const fn of functions(index)) {
		for (const param of fn.parameters) {
			if (param.type) {
				findings.push(
					...inspect(
						{
							node: param,
							type: checker.getTypeAtLocation(param),
							kind: "input",
						},
						index.outputs,
					),
				);
			}
		}

		const signature = checker.getSignatureFromDeclaration(fn);

		if (signature) {
			const type = checker.getReturnTypeOfSignature(signature);
			findings.push(
				...inspect({ node: fn, type, kind: "output" }, index.outputs),
			);
		}
	}

	return findings;
};

export const shapes = (graph: Pick<Graph, "modules">) => {
	return authored(graph).flatMap(checkFile);
};
