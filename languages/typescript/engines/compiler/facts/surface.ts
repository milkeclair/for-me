import * as is from "typescript/ast/is";
import type { Symbol as TsSymbol } from "typescript/sync";
import type { Operation, Surface } from "../../../../../policies/surface";
import type { Graph } from "../graph/inspect";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";
import { original } from "../references/original";
import { unwrap } from "../references/unwrap";
import { selectors } from "./selectors";

function definition(symbol: TsSymbol) {
	const declaration = symbol.valueDeclaration?.resolve();

	if (!declaration) {
		return;
	}

	if (is.isFunctionDeclaration(declaration)) {
		return declaration.name ?? declaration;
	}

	if (
		is.isVariableDeclaration(declaration) ||
		is.isExportAssignment(declaration)
	) {
		const expression = is.isVariableDeclaration(declaration)
			? declaration.initializer
			: declaration.expression;
		const value = expression && unwrap(expression);

		if (
			value &&
			(is.isArrowFunction(value) || is.isFunctionExpression(value))
		) {
			return is.isVariableDeclaration(declaration) ? declaration.name : value;
		}
	}
}

function published(
	index: Pick<FileIndex, "checker" | "source">,
	isEntry: boolean,
) {
	const { checker, source } = index;
	const module = checker.getSymbolOfSourceFile(source.fileName);
	const functions = new Map<number, Operation>();

	if (!module) {
		return functions;
	}

	for (const exposed of checker.getExportsOfModule(module)) {
		const symbol = original(checker, exposed);

		if (!symbol) {
			continue;
		}

		const node = definition(symbol);

		if (node?.getSourceFile().fileName !== source.fileName) {
			continue;
		}

		functions.set(symbol.id, {
			name: exposed.name,
			location: location(node),
			entry: isEntry,
			users: [],
		});
	}

	return functions;
}

function recordUsers(
	index: Pick<FileIndex, "checker" | "nodes">,
	functions: Map<number, Operation>,
) {
	const { checker, nodes } = index;
	const references = nodes.filter((node) => {
		if (is.isStringLiteral(node)) {
			return is.isElementAccessExpression(node.parent);
		}

		if (!is.isIdentifier(node)) {
			return false;
		}

		const parent = node.parent;

		return (
			!is.isImportSpecifier(parent) &&
			!is.isImportClause(parent) &&
			!is.isExportSpecifier(parent) &&
			!is.isTypeQueryNode(parent) &&
			!is.isQualifiedName(parent) &&
			!is.isPartOfTypeNode(node) &&
			!is.isJsxClosingElement(parent)
		);
	});
	// 型検査器との通信を識別子ごとに行わず、ファイル単位で解決する。
	const symbols = checker.getSymbolAtLocation(references);

	for (const [offset, node] of references.entries()) {
		const parent = node.parent;
		const binding = is.isShorthandPropertyAssignment(parent)
			? checker.getShorthandAssignmentValueSymbol(parent)
			: symbols[offset];
		const symbol = original(checker, binding);
		const target = symbol && functions.get(symbol.id);

		if (target) {
			const position = location(node);

			if (target.location !== position) {
				target.users.push(position);
			}
		}
	}
}

function runtimeFiles({ modules, roots }: Pick<Graph, "modules" | "roots">) {
	// 未使用ファイル検査の到達集合は import type の先も含む。
	const reachable = new Set(roots.production);

	for (const file of reachable) {
		for (const edge of modules.get(file)?.edges ?? []) {
			if (
				!edge.typeOnly &&
				!roots.tests.has(edge.target) &&
				!roots.helpers.has(edge.target)
			) {
				reachable.add(edge.target);
			}
		}
	}

	return [...modules].filter(
		([file, item]) => reachable.has(file) && !item.isGenerated,
	);
}

export function surface(graph: Pick<Graph, "modules" | "roots">): Surface {
	const { roots } = graph;
	const sources = runtimeFiles(graph);
	const functions = new Map(
		sources.flatMap(([file, item]) => [
			...published(
				item.index,
				roots.published.has(file) || roots.visible.has(file),
			),
		]),
	);
	const groups: string[][] = [];

	for (const [, item] of sources) {
		recordUsers(item.index, functions);
		groups.push(...selectors(item.index, functions));
	}

	return { functions: [...functions.values()], selectors: groups };
}
