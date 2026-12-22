import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

export const assertion = defineRule({
	query: ast("TS_AS_EXPRESSION", "TS_TYPE_ASSERTION_EXPRESSION"),
	run(node) {
		if (node.ty?.text !== "const") {
			registerDiagnostic(
				node,
				"error",
				"[types/assertion] 型アサーションを避けてください。",
			);
		}
	},
});
