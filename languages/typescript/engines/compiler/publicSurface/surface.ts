import * as is from "typescript/ast/is";
import type { Symbol as TsSymbol } from "typescript/sync";
import type {
	Operation,
	Surface,
} from "../../../../../tooling/policies/surface";
import type { Graph } from "../graph/inspect";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";
import { original } from "../references/original";
import { unwrap } from "../references/unwrap";
import { inventory } from "./inventory";
import { runtimeFiles } from "./runtimeFiles";
import { selectors } from "./selectors";
import { sourceUnit } from "./sourceUnit";

const definition = (symbol: TsSymbol) => {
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
};

const published = (
	index: Pick<FileIndex, "checker" | "source">,
	isEntry: boolean,
) => {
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
};

const recordUsers = (
	index: Pick<FileIndex, "checker" | "nodes">,
	{
		functions,
		connect,
	}: {
		functions: Map<number, Operation>;
		connect: ReturnType<typeof sourceUnit>["connect"];
	},
) => {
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
		connect(node, symbol);
		const target = symbol && functions.get(symbol.id);

		if (target) {
			const position = location(node);

			if (target.location !== position) {
				target.users.push(position);
			}
		}
	}
};

const collectTests = (
	input: ReturnType<typeof runtimeFiles>,
	roots: Graph["roots"],
) => {
	const result = inventory(input, roots);
	const functions = new Map<number, Operation>();

	for (const [path, item] of input.tests) {
		const { file, connect } = sourceUnit(item.index, {
			path,
			root: roots.tests.has(path),
		});
		recordUsers(item.index, { functions, connect });
		result.scope.tests.push(file);
	}

	return result;
};

export const surface = (graph: Pick<Graph, "modules" | "roots">): Surface => {
	const { roots } = graph;
	const input = runtimeFiles(graph);
	const { sources, reachable } = input;
	const functions = new Map(
		sources
			.filter(([file]) => reachable.has(file))
			.flatMap(([file, item]) => [
				...published(
					item.index,
					roots.published.has(file) || roots.visible.has(file),
				),
			]),
	);
	const groups: string[][] = [];

	const files = [];
	const inactive: string[] = [];

	for (const [path, item] of sources) {
		const { file, connect } = sourceUnit(item.index, {
			path,
			root: roots.production.has(path),
		});

		if (!reachable.has(path)) {
			if (file.body || file.exports.length) {
				inactive.push(path);
			}

			continue;
		}

		files.push(file);
		recordUsers(item.index, { functions, connect });
		groups.push(...selectors(item.index, functions));
	}

	return {
		inventory: collectTests(input, roots),
		files,
		inactive,
		functions: [...functions.values()],
		selectors: groups,
	};
};
