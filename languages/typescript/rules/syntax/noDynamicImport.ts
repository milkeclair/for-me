import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

export const noDynamicImport = defineRule({
	query: ast("JS_IMPORT_CALL_EXPRESSION"),
	run(node) {
		registerDiagnostic(
			node,
			"error",
			"[syntax/noDynamicImport] 動的 import を静的 import に変更してください。",
		);
	},
});
