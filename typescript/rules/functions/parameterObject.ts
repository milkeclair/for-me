import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const positionalLimit = 2;

export const parameterObject = defineRule({
	query: ast("JS_PARAMETERS"),
	run(node) {
		if (
			node.items.filter((item) => item.kind !== "TS_THIS_PARAMETER").length >
			positionalLimit
		) {
			registerDiagnostic(
				node,
				"error",
				"[functions/parameterObject] 3引数以上にはオブジェクト引数を使ってください。",
			);
		}
	},
});
