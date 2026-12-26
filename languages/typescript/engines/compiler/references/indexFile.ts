import type { Identifier, Node, SourceFile } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";

export const indexFile = (
	source: SourceFile,
	{ checker, outputs }: { checker: Checker; outputs: string[] },
) => {
	const nodes: Node[] = [];
	const identifiers = new Map<string, Identifier[]>();

	const visit = (node: Node) => {
		nodes.push(node);

		if (is.isIdentifier(node)) {
			const list = identifiers.get(node.text) ?? [];
			list.push(node);
			identifiers.set(node.text, list);
		}

		node.forEachChild(visit);
	};

	visit(source);
	const symbols = new Map<Node, number | undefined>();

	const identity = (node: Identifier) => {
		const parent = node.parent;

		if (is.isShorthandPropertyAssignment(parent)) {
			return checker.getShorthandAssignmentValueSymbol(parent)?.id;
		}

		if (!symbols.has(node)) {
			const batch = identifiers.get(node.text) ?? [node];
			const resolved = checker.getSymbolAtLocation(batch);
			batch.forEach((item, index) => {
				symbols.set(item, resolved[index]?.id);
			});
		}

		return symbols.get(node);
	};

	const uses = (name: Identifier) => {
		const id = identity(name);

		return (identifiers.get(name.text) ?? []).filter(
			(item) => item !== name && id !== undefined && identity(item) === id,
		);
	};

	return { source, checker, nodes, uses, outputs };
};

export type FileIndex = ReturnType<typeof indexFile>;
