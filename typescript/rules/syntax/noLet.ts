import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

export const noLet = defineRule({
	query: ast("JS_VARIABLE_DECLARATION", "JS_FOR_VARIABLE_DECLARATION"),
	run(node) {
		if (node.kindToken === "let") {
			registerDiagnostic(
				node,
				"error",
				"[syntax/noLet] let を避けてください。",
			);
		}
	},
});
