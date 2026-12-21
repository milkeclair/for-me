import { createRequire } from "node:module";
import { resolve } from "node:path";
import type {
	ExportDeclaration,
	ImportDeclaration,
	Node,
	SourceFile,
	StringLiteralLikeNode,
} from "typescript/ast";

type Guards = typeof import("typescript/ast/is");
export interface Link {
	source: StringLiteralLikeNode;
	names: string[];
}

function names(node: ImportDeclaration | ExportDeclaration, is: Guards) {
	if (is.isExportDeclaration(node)) {
		const clause = node.exportClause;

		return clause && is.isNamedExports(clause)
			? clause.elements.map((item) => (item.propertyName ?? item.name).text)
			: ["*"];
	}

	const clause = node.importClause;
	const bindings = clause?.namedBindings;
	const result = clause?.name ? ["default"] : [];

	if (bindings) {
		result.push(
			...(is.isNamedImports(bindings)
				? bindings.elements.map((item) => (item.propertyName ?? item.name).text)
				: ["*"]),
		);
	}

	return result;
}

function reference(node: Node, is: Guards): Link | undefined {
	if (is.isImportDeclaration(node) || is.isExportDeclaration(node)) {
		const source = node.moduleSpecifier;

		if (source && is.isStringLiteral(source)) {
			return { source, names: names(node, is) };
		}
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
		};
	}

	if (
		is.isExternalModuleReference(node) &&
		is.isStringLiteral(node.expression)
	) {
		return { source: node.expression, names: ["*"] };
	}
}

export function imports(file: SourceFile) {
	const local = createRequire(resolve("package.json"));
	const is: Guards = local("typescript/ast/is");
	const links: Link[] = [];

	function visit(node: Node) {
		const link = reference(node, is);

		if (link) {
			links.push(link);
		}

		node.forEachChild(visit);
	}

	visit(file);

	return links;
}
