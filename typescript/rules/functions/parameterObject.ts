import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const positionalLimit = 2;

export const parameterObject = defineRule({
	query: ast("JS_PARAMETERS"),
	run(node) {
		if (node.items.length > positionalLimit) {
			registerDiagnostic(
				node,
				"error",
				"3引数以上にはオブジェクト引数を使ってください。",
			);
		}
	},
});
