import type { Node, TypeElement } from "typescript/ast";
import * as is from "typescript/ast/is";
import { generated } from "../../engines/compiler/graph/generated";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { functions } from "../../engines/compiler/references/functions";
import type { FileIndex } from "../../engines/compiler/references/indexFile";
import { location } from "../../engines/compiler/references/location";
import { shapes } from "../../engines/compiler/types/shapes";

const limit = 4;

function simple(field: TypeElement) {
	if (!is.isPropertySignatureDeclaration(field) || !field.type) {
		return false;
	}

	const type = field.type;

	if (is.isFunctionTypeNode(type)) {
		return (
			type.parameters.length <= 1 &&
			!type.typeParameters &&
			!is.isTypeLiteralNode(type.type)
		);
	}

	return (
		!is.isUnionTypeNode(type) &&
		!is.isIntersectionTypeNode(type) &&
		!is.isTypeLiteralNode(type)
	);
}

function render(node: Node): boolean {
	if (
		is.isJsxElement(node) ||
		is.isJsxSelfClosingElement(node) ||
		is.isJsxFragment(node)
	) {
		return true;
	}

	if (is.isFunctionLike(node)) {
		return false;
	}

	return !!node.forEachChild((child) => render(child) || undefined);
}

function componentTypes(index: Pick<FileIndex, "nodes">) {
	const result = new Set<Node>();

	for (const fn of functions(index)) {
		if (!fn.body || !render(fn.body)) {
			continue;
		}

		const type = fn.parameters[0]?.type;

		if (type && is.isTypeReferenceNode(type)) {
			result.add(type.typeName);
		}
	}

	return result;
}

function fields(node: Node) {
	if (is.isInterfaceDeclaration(node) && !node.heritageClauses) {
		return node.members;
	}

	if (is.isTypeAliasDeclaration(node) && is.isTypeLiteralNode(node.type)) {
		return node.type.members;
	}
}

function inspect(index: FileIndex, used: Set<string>) {
	const props = componentTypes(index);
	const repeated = new Set(
		shapes(index)
			.filter((item) => item.duplicates.length > 1)
			.map((item) => item.node),
	);

	return index.source.statements.flatMap((node) => {
		if (
			!(is.isTypeAliasDeclaration(node) || is.isInterfaceDeclaration(node)) ||
			node.typeParameters ||
			used.has(node.name.text) ||
			repeated.has(node)
		) {
			return [];
		}

		const items = fields(node);

		if (!items?.length || items.length > limit || !items.every(simple)) {
			return [];
		}

		const refs = index.uses(node.name);

		if (refs.length !== 1 || !props.has(refs[0])) {
			return [];
		}

		return [
			{
				file: location(node),
				rule: "react/inlineProps",
				message: `${node.name.text} はこのコンポーネントだけで使うため、引数に直接記述してください。`,
			},
		];
	});
}

export function inlineProps(graph: Omit<Graph, "project">) {
	return [...graph.modules].flatMap(([file, { index }]) => {
		if (!file.endsWith("tsx") || generated(file)) {
			return [];
		}

		const used = new Set([
			...(graph.production.references.get(file) ?? []),
			...(graph.tests.references.get(file) ?? []),
		]);

		if (graph.roots.published.has(file)) {
			index.checker
				.getSymbolOfSourceFile(index.source.fileName)
				?.getExports()
				.forEach((field) => {
					used.add(field.name);
				});
		}

		return used.has("*") ? [] : inspect(index, used);
	});
}
