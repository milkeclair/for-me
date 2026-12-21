import type {
	InterfaceDeclaration,
	TypeAliasDeclaration,
} from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "../references/indexFile";

type Definition = InterfaceDeclaration | TypeAliasDeclaration;
const minimum = 3;

function properties(index: Pick<FileIndex, "checker">, node: Definition) {
	const members = is.isInterfaceDeclaration(node) ? node.members : undefined;
	const fields =
		is.isTypeAliasDeclaration(node) && is.isTypeLiteralNode(node.type)
			? node.type.members
			: members;

	if (
		!fields ||
		fields.length < minimum ||
		!fields.every(is.isPropertySignatureDeclaration)
	) {
		return;
	}

	const result = new Set<string>();

	for (const field of fields) {
		const type = index.checker.getTypeAtLocation(field);
		const value = type.getCallSignatures().length
			? index.checker.typeToString(type)
			: type.id;
		const key = field.name.getText();
		const modifiers = field.modifiers?.map((item) => item.getText()).join(" ");

		result.add(JSON.stringify([key, value, !!field.postfixToken, modifiers]));
	}

	return result;
}

function internal(node: Definition) {
	if (node.modifiers?.some((item) => item.getText() === "export")) {
		return false;
	}

	return (
		!node.typeParameters &&
		!(is.isInterfaceDeclaration(node) && node.heritageClauses)
	);
}

export function shapes(index: FileIndex) {
	return index.source.statements.flatMap((node) => {
		if (
			!(is.isTypeAliasDeclaration(node) || is.isInterfaceDeclaration(node)) ||
			!internal(node)
		) {
			return [];
		}

		const fields = properties(index, node);

		return fields ? [{ node, fields }] : [];
	});
}
