import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const positionalLimit = 2;
const nestingLimit = 2;
const functions =
	/^JS_(FUNCTION_DECLARATION|FUNCTION_EXPRESSION|ARROW_FUNCTION_EXPRESSION|FUNCTION_EXPORT_DEFAULT_DECLARATION|METHOD_OBJECT_MEMBER)$/;

export const checkFunctions = defineRule({
	query: ast(
		"JS_PARAMETERS",
		"JS_CALL_EXPRESSION",
		"JS_FUNCTION_DECLARATION",
		"JS_FUNCTION_EXPRESSION",
		"JS_ARROW_FUNCTION_EXPRESSION",
		"JS_METHOD_OBJECT_MEMBER",
	),
	run(node) {
		if (node.kind === "JS_PARAMETERS") {
			if (node.items.length > positionalLimit) {
				registerDiagnostic(
					node,
					"error",
					"3引数以上にはオブジェクト引数を使ってください。",
				);
			}
		} else if (node.kind === "JS_CALL_EXPRESSION") {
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
					"真偽値の位置引数に名前を付けてください。",
				);
			}
		} else if (
			node.ancestors().filter((parent) => functions.test(parent.kind)).length >
			nestingLimit
		) {
			registerDiagnostic(
				node,
				"error",
				"関数のネストは2段以内にしてください。",
			);
		}
	},
});
