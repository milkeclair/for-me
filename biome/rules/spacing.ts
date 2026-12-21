import type { AnyJsModuleItem } from "@biomejs/runtime/plugin";
import {
	ast,
	defineRule,
	type JsAstNode,
	registerDiagnostic,
} from "@biomejs/runtime/plugin";

function isFunction(statement: AnyJsModuleItem) {
	const clause =
		statement.kind === "JS_EXPORT" ? statement.exportClause : statement;

	if (clause?.kind === "JS_EXPORT_DEFAULT_DECLARATION_CLAUSE") {
		return (
			clause.declaration?.kind === "JS_FUNCTION_EXPORT_DEFAULT_DECLARATION"
		);
	}

	if (
		clause?.kind === "JS_VARIABLE_STATEMENT" ||
		clause?.kind === "JS_VARIABLE_DECLARATION_CLAUSE"
	) {
		return clause.declaration?.declarators.some((entry) =>
			/^JS_(ARROW_)?FUNCTION_EXPRESSION$/.test(
				entry.initializer?.expression?.kind ?? "",
			),
		);
	}

	return clause?.kind === "JS_FUNCTION_DECLARATION";
}

function blank(node: JsAstNode) {
	const prefix = node
		.leadingTrivia()
		.map((piece) => piece.text)
		.join("");

	return /\n[ \t\r]*\n/.test(prefix);
}

const declarationLimit = 5;
const control = /^JS_(IF|SWITCH|FOR|FOR_IN|FOR_OF|WHILE|DO_WHILE)_STATEMENT$/;

function isVariable(item: AnyJsModuleItem) {
	return (
		item.kind === "JS_VARIABLE_STATEMENT" ||
		(item.kind === "JS_EXPORT" &&
			item.exportClause?.kind === "JS_VARIABLE_DECLARATION_CLAUSE")
	);
}

function spacing(statements: readonly AnyJsModuleItem[]) {
	statements.forEach((current, index) => {
		const previous = statements[index - 1];

		if (!previous || blank(current)) {
			return;
		}

		if (current.kind === "JS_RETURN_STATEMENT") {
			registerDiagnostic(
				current,
				"error",
				"return の前に空行を入れてください。",
			);
		} else if (isFunction(previous) && isFunction(current)) {
			registerDiagnostic(current, "error", "関数の間に空行を入れてください。");
		} else if (control.test(current.kind) || control.test(previous.kind)) {
			registerDiagnostic(
				current,
				"error",
				"分岐・ループの前後に空行を入れてください。",
			);
		} else if (
			index >= declarationLimit &&
			statements
				.slice(index - declarationLimit, index + 1)
				.every((item, offset) => isVariable(item) && (!offset || !blank(item)))
		) {
			registerDiagnostic(
				current,
				"error",
				"連続する宣言は5文以内にしてください。",
			);
		}
	});
}

export const checkSpacing = defineRule({
	query: ast("JS_MODULE", "JS_FUNCTION_BODY", "JS_BLOCK_STATEMENT"),
	run(node) {
		spacing(node.kind === "JS_MODULE" ? node.items : node.statements);
	},
});
