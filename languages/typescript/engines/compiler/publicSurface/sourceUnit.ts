import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Symbol as TsSymbol } from "typescript/sync";
import type { SourceUnit } from "../../../../../tooling/policies/inventory";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";
import { original } from "../references/original";
import { flow } from "./flow";

const valueName = (symbol: TsSymbol | undefined) => {
	const node = symbol?.valueDeclaration?.resolve();

	if (!node) {
		return;
	}

	if (is.isFunctionDeclaration(node) || is.isClassDeclaration(node)) {
		return node.name ?? node;
	}

	if (is.isVariableDeclaration(node) || is.isEnumDeclaration(node)) {
		return node.name;
	}

	if (is.isExportAssignment(node)) {
		return node.expression;
	}
};

const enclosing = (node: Node): Node | undefined => {
	if (is.isSourceFile(node)) {
		return;
	}

	if (
		is.isVariableDeclaration(node) &&
		is.isVariableStatement(node.parent.parent) &&
		is.isSourceFile(node.parent.parent.parent)
	) {
		return node.name;
	}

	if (is.isSourceFile(node.parent)) {
		if (is.isFunctionDeclaration(node) || is.isClassDeclaration(node)) {
			return node.name ?? node;
		}

		if (is.isExportAssignment(node)) {
			return node.expression;
		}

		return node;
	}

	return enclosing(node.parent);
};

const runtime = (node: Node) => {
	return (
		!is.isInterfaceDeclaration(node) &&
		!is.isTypeAliasDeclaration(node) &&
		!is.isExportDeclaration(node) &&
		!(is.isImportDeclaration(node) && node.importClause)
	);
};

export const sourceUnit = (
	index: Pick<FileIndex, "checker" | "source">,
	settings: { path: string; root: boolean },
) => {
	const { source, checker } = index;
	const module = checker.getSymbolOfSourceFile(source.fileName);
	const symbols = module ? checker.getExportsOfModule(module) : [];
	const outputs = symbols.flatMap((symbol) => {
		const value = valueName(original(checker, symbol));

		if (!value) {
			return [];
		}

		return [{ name: symbol.name, location: location(value) }];
	});

	const file: SourceUnit = {
		...settings,
		body: source.statements.some(runtime),
		exports: outputs,
		links: [],
	};

	const connect = (node: Node, symbol: TsSymbol | undefined) => {
		const value = valueName(symbol);

		if (!value || value === node) {
			return;
		}

		const owner = enclosing(node);

		if (!owner) {
			return;
		}

		const target = location(value);

		if (target.includes("node_modules/") || target.startsWith("../")) {
			return;
		}

		file.links.push({
			owner: location(owner),
			target,
			use: location(node),
			flow: flow(node),
		});
	};

	return { file, connect };
};
