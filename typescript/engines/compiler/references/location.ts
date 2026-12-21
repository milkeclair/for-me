import { relative } from "node:path";
import type { Node } from "typescript/ast";

export function location(node: Node) {
	const source = node.getSourceFile();
	const { line, character } = source.getLineAndCharacterOfPosition(
		node.getStart(),
	);

	return `${relative(process.cwd(), source.fileName)}:${line + 1}:${character + 1}`;
}
