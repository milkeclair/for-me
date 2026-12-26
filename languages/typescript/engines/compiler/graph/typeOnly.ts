import type { Node } from "typescript/ast";
import * as is from "typescript/ast/is";

export const typeOnly = (node: Node): boolean => {
	if (is.isImportDeclaration(node)) {
		const clause = node.importClause;
		const bindings = clause?.namedBindings;

		return !!(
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

		return !!(
			node.isTypeOnly ||
			(clause &&
				is.isNamedExports(clause) &&
				clause.elements.length &&
				clause.elements.every((field) => field.isTypeOnly))
		);
	}

	return is.isTypeAliasDeclaration(node) || is.isInterfaceDeclaration(node);
};
