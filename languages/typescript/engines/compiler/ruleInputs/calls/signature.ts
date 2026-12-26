import type { Node, SignatureDeclaration } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { FileIndex } from "../../references/indexFile";

export const signature = (
	fn: SignatureDeclaration,
	index: Pick<FileIndex, "uses">,
) => {
	const names = new Map<Node, string>();

	const bind = (node: Node) => {
		if (
			(is.isParameterDeclaration(node) || is.isVariableDeclaration(node)) &&
			is.isIdentifier(node.name)
		) {
			const token = `$${names.size}`;
			names.set(node.name, token);

			for (const use of index.uses(node.name)) {
				names.set(use, token);
			}
		}

		node.forEachChild(bind);
	};

	bind(fn);

	const render = (node: Node): string => {
		if ("name" in fn && node === fn.name) {
			return "";
		}

		if (names.has(node)) {
			return names.get(node) ?? "";
		}

		const parts: string[] = [];
		const operator = "operator" in node ? String(node.operator) : "";
		node.forEachChild((child) => {
			parts.push(render(child));
		});

		return parts.length
			? `${node.kind}:${operator}(${parts.join(",")})`
			: JSON.stringify(node.getText());
	};

	return render(fn);
};
