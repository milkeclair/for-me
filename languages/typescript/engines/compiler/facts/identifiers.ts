import * as is from "typescript/ast/is";
import type { FileIndex } from "../references/indexFile";
import { location } from "../references/location";

export function identifiers({ nodes }: Pick<FileIndex, "nodes">) {
	return nodes.filter(is.isIdentifier).flatMap((node) => {
		const { parent, text } = node;

		if (!("name" in parent) || parent.name !== node) {
			return [];
		}

		const binding =
			is.isVariableDeclaration(parent) ||
			is.isParameterDeclaration(parent) ||
			is.isBindingElement(parent) ||
			is.isFunctionDeclaration(parent) ||
			is.isFunctionExpression(parent) ||
			is.isClassLikeDeclaration(parent) ||
			is.isImportClause(parent) ||
			is.isNamespaceImport(parent) ||
			(is.isImportSpecifier(parent) && !!parent.propertyName);
		const member =
			is.isMethodDeclaration(parent) ||
			is.isPropertySignatureDeclaration(parent) ||
			is.isMethodSignatureDeclaration(parent) ||
			is.isPropertyAssignment(parent) ||
			is.isPropertyDeclaration(parent);
		const type =
			is.isInterfaceDeclaration(parent) ||
			is.isTypeAliasDeclaration(parent) ||
			is.isTypeParameterDeclaration(parent) ||
			is.isEnumDeclaration(parent);

		if (
			(!binding && !member && !type) ||
			(member &&
				/^(WEB_EXT_API_KEY|WEB_EXT_API_SECRET|getBoundingClientRect)$/.test(
					text,
				))
		) {
			return [];
		}

		return [
			{ kind: "identifier", file: location(node), name: text, single: binding },
		];
	});
}
