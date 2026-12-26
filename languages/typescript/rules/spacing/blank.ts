import type { JsAstNode } from "@biomejs/runtime/plugin";

export const blank = (node: JsAstNode) => {
	const prefix = node
		.leadingTrivia()
		.map((piece) => piece.text)
		.join("");

	return /\n[ \t\r]*\n/.test(prefix);
};
