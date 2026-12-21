import { basename } from "node:path";
import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import { generated } from "../../engines/compiler/graph/generated";
import type { Graph } from "../../engines/compiler/graph/inspect";

function contract(node: Node) {
	if (is.isImportDeclaration(node)) {
		const clause = node.importClause;
		const bindings = clause?.namedBindings;

		return (
			clause &&
			(is.isTypeOnlyImportDeclaration(clause) ||
				(!clause.name &&
					bindings &&
					is.isNamedImports(bindings) &&
					bindings.elements.length &&
					bindings.elements.every((field) => field.isTypeOnly)))
		);
	}

	if (is.isExportDeclaration(node)) {
		const clause = node.exportClause;

		return (
			node.isTypeOnly ||
			(clause &&
				is.isNamedExports(clause) &&
				clause.elements.length &&
				clause.elements.every((field) => field.isTypeOnly))
		);
	}

	return is.isTypeAliasDeclaration(node) || is.isInterfaceDeclaration(node);
}

export function typeOnlyContract({ modules }: Pick<Graph, "modules">) {
	return [...modules].flatMap(([file, { index }]) => {
		if (
			basename(file) !== "contracts.ts" ||
			generated(file) ||
			index.source.statements.every(contract)
		) {
			return [];
		}

		return [
			{
				file,
				rule: "modules/typeOnlyContract",
				message:
					"contracts.ts には型宣言と型専用の import・export だけを置いてください。",
			},
		];
	});
}
