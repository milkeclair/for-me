import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Fact } from "../../../../../tooling/policies/subject";
import type { Graph } from "../graph/inspect";
import { authored } from "../references/authored";
import { functions } from "../references/functions";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";
import { members } from "../references/members";
import { localFields } from "../types/localFields";

const inspect = (index: FileIndex, node: Node): Fact[] => {
	const type = index.checker.getTypeAtLocation(node).getNonNullableType();
	const fields = localFields(type, index.outputs);

	if (!fields.length) {
		return [];
	}

	const used = members(index, node);
	const selected = fields.filter((field) => used.includes(field.name));

	if (used.includes("*") || !selected.length) {
		return [];
	}

	return [
		{
			file: location(node),
			subject: {
				kind: "shape",
				role: "usage",
				properties: fields.length,
				unused: fields.length - selected.length,
			},
		},
	];
};

const input = (index: FileIndex, name: Node) => {
	if (!is.isObjectBindingPattern(name)) {
		return inspect(index, name);
	}

	const nested = name.elements.flatMap((field) =>
		field.name && !field.dotDotDotToken ? inspect(index, field.name) : [],
	);

	return [...inspect(index, name), ...nested];
};

export const usage = (graph: Pick<Graph, "modules">) => {
	return authored(graph).flatMap((index) => {
		const params = functions(index).flatMap((fn) => fn.parameters);

		return params.flatMap((param) =>
			param.type ? input(index, param.name) : [],
		);
	});
};
