import type { AnyJsModuleItem } from "@biomejs/runtime/plugin";
import { requireBlank } from "./requireBlank.ts";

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
		return (
			clause.declaration?.declarators.some((entry) => {
				const kind = entry.initializer?.expression?.kind;

				return (
					kind === "JS_ARROW_FUNCTION_EXPRESSION" ||
					kind === "JS_FUNCTION_EXPRESSION"
				);
			}) ?? false
		);
	}

	return clause?.kind === "JS_FUNCTION_DECLARATION";
}

export const betweenFunctions = requireBlank({
	when: ({ previous, current }) => isFunction(previous) && isFunction(current),
	message: "[spacing/betweenFunctions] 関数の間に空行を入れてください。",
});
