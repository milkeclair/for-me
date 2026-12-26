import type { Node, SwitchStatement } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Operation } from "../../../../../tooling/policies/surface";
import type { FileIndex } from "../references/indexFile";
import { original } from "../references/original";
import { unwrap } from "../references/unwrap";

const alternatives = (node: SwitchStatement) => {
	const results: Node[] = [];

	for (const clause of node.caseBlock.clauses) {
		if (!is.isCaseClause(clause)) {
			continue;
		}

		const [statement] = clause.statements;

		if (
			clause.statements.length !== 1 ||
			!is.isReturnStatement(statement) ||
			!statement.expression
		) {
			return [];
		}

		const choice = unwrap(statement.expression);
		results.push(is.isCallExpression(choice) ? choice.expression : choice);
	}

	return results;
};

const indexedCall = (node: Node) => {
	const access = node.parent;

	if (is.isTypeQueryNode(access)) {
		return true;
	}

	return (
		is.isElementAccessExpression(access) &&
		access.expression === node &&
		is.isCallExpression(access.parent) &&
		access.parent.expression === access
	);
};

const tableValues = (
	node: Node | undefined,
	index: Pick<FileIndex, "uses" | "source">,
): readonly Node[] => {
	if (
		!node ||
		!is.isVariableDeclaration(node) ||
		!node.initializer ||
		!is.isIdentifier(node.name)
	) {
		return [];
	}

	// 再代入や別名からの書き換えが可能なら、初期値から公開範囲を確定しない。
	if (
		node.getSourceFile() !== index.source ||
		!index.uses(node.name).every(indexedCall)
	) {
		return [];
	}

	const value = unwrap(node.initializer);

	return is.isObjectLiteralExpression(value) ? value.properties : [];
};

const choicesFor = (index: Pick<FileIndex, "checker" | "uses" | "source">) => {
	const { checker } = index;

	const symbol = (node: Node) => {
		const binding = is.isShorthandPropertyAssignment(node)
			? checker.getShorthandAssignmentValueSymbol(node)
			: checker.getSymbolAtLocation(node);

		return original(checker, binding);
	};

	const isParameter = (node: Node) => {
		const declaration = symbol(node)?.valueDeclaration?.resolve();

		return declaration && is.isParameterDeclaration(declaration);
	};

	const choices = (node: Node): readonly Node[] => {
		if (is.isSwitchStatement(node) && isParameter(node.expression)) {
			return alternatives(node);
		}

		if (
			!is.isCallExpression(node) ||
			!is.isElementAccessExpression(node.expression)
		) {
			return [];
		}

		const access = node.expression;

		if (!isParameter(access.argumentExpression)) {
			return [];
		}

		const table = symbol(access.expression)?.valueDeclaration?.resolve();

		return tableValues(table, index);
	};

	return { symbol, choices };
};

export const selectors = (
	index: Pick<FileIndex, "checker" | "nodes" | "uses" | "source">,
	functions: Map<number, Operation>,
) => {
	const { symbol, choices } = choicesFor(index);
	const groups: string[][] = [];

	for (const node of index.nodes) {
		const values = choices(node);

		if (values.length <= 1) {
			continue;
		}

		const locations = [
			...new Set(
				values.map((item) => {
					const value = is.isPropertyAssignment(item) ? item.initializer : item;
					const target = symbol(unwrap(value));

					return target && functions.get(target.id)?.location;
				}),
			),
		];

		// 解決できた項目だけで公開範囲を確定すると、残りを内部実装と誤認する。
		if (locations.every((item) => item !== undefined) && locations.length > 1) {
			groups.push(locations);
		}
	}

	return groups;
};
