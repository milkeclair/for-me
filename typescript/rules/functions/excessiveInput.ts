import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Finding } from "../../diagnostic";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { authored } from "../../engines/compiler/references/authored";
import { functions } from "../../engines/compiler/references/functions";
import type { FileIndex } from "../../engines/compiler/references/indexFile";
import { location } from "../../engines/compiler/references/location";
import { members } from "../../engines/compiler/references/members";
import { localFields } from "../../engines/compiler/types/localFields";

const minimumUnused = 3;

function inspect(index: FileIndex, node: Node): Finding[] {
	const type = index.checker.getTypeAtLocation(node).getNonNullableType();
	const fields = localFields(type);

	if (fields.length <= minimumUnused) {
		return [];
	}

	const used = members(index, node);
	const selected = fields.filter((field) => used.includes(field.name));

	if (
		used.includes("*") ||
		!selected.length ||
		fields.length - selected.length < minimumUnused
	) {
		return [];
	}

	const names = selected.map((item) => item.name).join(", ");

	return [
		{
			file: location(node),
			rule: "functions/excessiveInput",
			message: `${fields.length} 項目のうち ${names} だけを使用しています。`,
		},
	];
}

function input(index: FileIndex, name: Node): Finding[] {
	if (!is.isObjectBindingPattern(name)) {
		return inspect(index, name);
	}

	const nested = name.elements.flatMap((field) =>
		field.name && !field.dotDotDotToken ? inspect(index, field.name) : [],
	);

	return [...inspect(index, name), ...nested];
}

export function excessiveInput(graph: Pick<Graph, "modules">) {
	const findings: Finding[] = [];

	for (const index of authored(graph)) {
		const params = functions(index).flatMap((fn) => fn.parameters);

		for (const param of params) {
			if (param.type) {
				findings.push(...input(index, param.name));
			}
		}
	}

	return findings;
}
