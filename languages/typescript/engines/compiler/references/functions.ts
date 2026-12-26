import * as is from "typescript/ast/is";
import type { FileIndex } from "./indexFile";

export const functions = (index: Pick<FileIndex, "nodes">) => {
	return index.nodes
		.filter(
			(node) =>
				is.isFunctionDeclaration(node) ||
				is.isMethodDeclaration(node) ||
				is.isFunctionExpression(node) ||
				is.isArrowFunction(node),
		)
		.filter((node) => node.body);
};
