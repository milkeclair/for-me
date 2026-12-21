import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Type } from "typescript/sync";
import type { Finding } from "../../diagnostic";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import { functions } from "../../engines/compiler/references/functions";
import type { FileIndex } from "../../engines/compiler/references/indexFile";
import { location } from "../../engines/compiler/references/location";
import { localFields } from "../../engines/compiler/types/localFields";

const limits = { model: 7, input: 5, output: 5 };

const labels = { model: "型", input: "引数", output: "戻り値" };

interface Subject {
	node: Node;
	type: Type;
	kind: keyof typeof limits;
}

function inspect({ node, type, kind }: Subject): Finding[] {
	if (type.isUnionType()) {
		return type
			.getTypes()
			.flatMap((variant) => inspect({ node, type: variant, kind }));
	}

	const limit = limits[kind];
	const count = localFields(type).length;

	if (count <= limit) {
		return [];
	}

	return [
		{
			file: location(node),
			rule: "types/propertyCount",
			message: `${labels[kind]}のプロパティが ${count} 個あります。上限は ${limit} 個です。`,
		},
	];
}

function checkFile(index: FileIndex) {
	const findings: Finding[] = [];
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

export function propertyCount(graph: Pick<Graph, "modules">) {
	return authored(graph).flatMap(checkFile);
}
