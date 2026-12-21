import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

export const booleanArgument = defineRule({
	query: ast("JS_CALL_EXPRESSION"),
	run(node) {
		if (
			node.arguments &&
			node.arguments.args.length > 1 &&
			node.arguments.args.some(
				(arg) => arg.kind === "JS_BOOLEAN_LITERAL_EXPRESSION",
			)
		) {
			registerDiagnostic(
				node,
				"error",
				"[functions/booleanArgument] 真偽値の位置引数に名前を付けてください。",
			);
		}
	},
});
