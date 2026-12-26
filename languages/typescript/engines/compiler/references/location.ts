import { relative } from "node:path";
import type { Node } from "typescript/ast";

export const location = (node: Node, position = node.getStart()) => {
	const source = node.getSourceFile();
	const { line, character } = source.getLineAndCharacterOfPosition(position);

	return `${relative(process.cwd(), source.fileName)}:${line + 1}:${character + 1}`;
};
