import {
	ast,
	defineRule,
	type JsAstNode,
	registerDiagnostic,
} from "@biomejs/runtime/plugin";

const nestingLimit = 2;
const functions = new Set<JsAstNode["kind"]>([
	"JS_FUNCTION_DECLARATION",
	"JS_FUNCTION_EXPRESSION",
	"JS_ARROW_FUNCTION_EXPRESSION",
	"JS_FUNCTION_EXPORT_DEFAULT_DECLARATION",
	"JS_METHOD_OBJECT_MEMBER",
]);

export const nesting = defineRule({
	query: ast(
		"JS_FUNCTION_DECLARATION",
		"JS_FUNCTION_EXPRESSION",
		"JS_ARROW_FUNCTION_EXPRESSION",
		"JS_METHOD_OBJECT_MEMBER",
	),
	run(node) {
		const parents = node
			.ancestors()
			.filter((parent) => functions.has(parent.kind));

		if (parents.length > nestingLimit) {
			registerDiagnostic(
				node,
				"error",
				"[functions/nesting] 関数のネストは2段以内にしてください。",
			);
		}
	},
});
