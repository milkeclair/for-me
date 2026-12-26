import type { Identifier, Node, ParameterDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Fact } from "../../../../../tooling/policies/subject";
import { localFields } from "../types/localFields";
import { functions } from "./functions";
import type { FileIndex } from "./indexFile";
import { location } from "./location";

const destination = (reference: Node) => {
	const parent = reference.parent;

	if (is.isCallExpression(parent)) {
		const args: readonly Node[] = parent.arguments;
		const position = args.indexOf(reference);

		if (position >= 0) {
			return { call: parent, slot: String(position) };
		}
	}

	if (is.isJsxExpression(parent) && is.isJsxAttribute(parent.parent)) {
		const attribute = parent.parent;
		const call = attribute.parent.parent;

		if (is.isJsxOpeningElement(call) || is.isJsxSelfClosingElement(call)) {
			return { call, slot: attribute.name.getText() };
		}
	}
};

const targets = (index: FileIndex, name: Identifier) => {
	const refs = index.uses(name);

	if (!refs.length || refs.some((item) => !destination(item))) {
		return [];
	}

	const type = index.checker.getTypeAtLocation(name);
	const properties = localFields(type, index.outputs).length;

	if (!properties) {
		return [];
	}

	return refs.flatMap((item) => {
		const target = destination(item);

		if (!target) {
			return [];
		}

		const signature = index.checker.getResolvedSignature(target.call);
		const declaration = signature.declaration?.resolve();

		return declaration
			? [{ target: `${location(declaration)}#${target.slot}`, properties }]
			: [];
	});
};

const bindings = (param: ParameterDeclaration, position: number) => {
	const { name } = param;

	if (is.isIdentifier(name)) {
		return [{ name, slot: String(position) }];
	}

	if (!is.isObjectBindingPattern(name)) {
		return [];
	}

	return name.elements.flatMap((field) => {
		if (!field.name || !is.isIdentifier(field.name) || field.dotDotDotToken) {
			return [];
		}

		const slot = (field.propertyName ?? field.name).getText();

		return slot === "children" ? [] : [{ name: field.name, slot }];
	});
};

export const forwarding = (index: FileIndex) => {
	const edges: Fact[] = [];

	for (const fn of functions(index)) {
		if (is.isCallExpression(fn.parent)) {
			continue;
		}

		const params = fn.parameters.flatMap(bindings);

		for (const { name, slot } of params) {
			const links = targets(index, name);

			if (links.length) {
				edges.push(
					...links.map<Fact>((link) => ({
						file: location(fn),
						subject: {
							kind: "forward",
							source: `${location(fn)}#${slot}`,
							...link,
						},
					})),
				);
			}
		}
	}

	return edges;
};
