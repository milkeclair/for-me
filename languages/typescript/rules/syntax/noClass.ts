import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

export const noClass = defineRule({
	query: ast(
		"JS_CLASS_DECLARATION",
		"JS_CLASS_EXPRESSION",
		"JS_CLASS_EXPORT_DEFAULT_DECLARATION",
	),
	run(node) {
		registerDiagnostic(
			node,
			"error",
			"[syntax/noClass] クラスを避けてください。",
		);
	},
});
