import type { ImportClause, Node, StringLiteralLikeNode } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "../references/indexFile";
import { members } from "../references/members";
import { typeOnly } from "./typeOnly";

interface Link {
	source: StringLiteralLikeNode;
	names: string[];
	typeOnly: boolean;
}

const names = (
	index: Pick<FileIndex, "checker" | "uses">,
	clause?: ImportClause,
) => {
	const result: string[] = [];

	const add = (key: string, name: NonNullable<ImportClause["name"]>) => {
		result.push(key);

		for (const field of members(index, name)) {
			result.push(`${key}.${field}`);
		}
	};

	if (clause?.name) {
		add("default", clause.name);
	}

	const bindings = clause?.namedBindings;

	if (bindings && is.isNamedImports(bindings)) {
		for (const entry of bindings.elements) {
			add((entry.propertyName ?? entry.name).text, entry.name);
		}
	} else if (bindings) {
		result.push(...members(index, bindings.name));
	}

	return result;
};

const reference = (
	node: Node,
	index: Pick<FileIndex, "checker" | "uses">,
): Link | undefined => {
	if (
		is.isImportDeclaration(node) &&
		is.isStringLiteral(node.moduleSpecifier)
	) {
		return {
			source: node.moduleSpecifier,
			names: names(index, node.importClause),
			typeOnly: typeOnly(node),
		};
	}

	if (
		is.isExportDeclaration(node) &&
		node.moduleSpecifier &&
		is.isStringLiteral(node.moduleSpecifier)
	) {
		const clause = node.exportClause;
		const exported =
			clause && is.isNamedExports(clause)
				? clause.elements.map((item) => (item.propertyName ?? item.name).text)
				: ["*"];

		return {
			source: node.moduleSpecifier,
			names: exported,
			typeOnly: typeOnly(node),
		};
	}

	if (
		is.isImportTypeNode(node) &&
		is.isLiteralTypeNode(node.argument) &&
		is.isStringLiteral(node.argument.literal)
	) {
		const key = node.qualifier;

		return {
			source: node.argument.literal,
			names: [key && is.isIdentifier(key) ? key.text : "*"],
			typeOnly: true,
		};
	}

	if (
		is.isExternalModuleReference(node) &&
		is.isStringLiteral(node.expression)
	) {
		return { source: node.expression, names: ["*"], typeOnly: false };
	}
};

const common = (node: Node): Link | undefined => {
	if (
		!is.isCallExpression(node) ||
		!is.isIdentifier(node.expression) ||
		node.expression.text !== "require"
	) {
		return;
	}

	const [source] = node.arguments;

	if (source && is.isStringLiteral(source)) {
		return { source, names: ["*"], typeOnly: false };
	}
};

export const imports = (index: FileIndex) => {
	const links: Link[] = [];

	for (const node of index.nodes) {
		const link = reference(node, index) ?? common(node);

		if (link) {
			links.push(link);
		}
	}

	return links;
};
