import {
	type AnyJsModuleItem,
	ast,
	defineRule,
	registerDiagnostic,
} from "@biomejs/runtime/plugin";
import { blank } from "./blank.ts";

const declarationLimit = 5;

function isVariable(item: AnyJsModuleItem) {
	return (
		item.kind === "JS_VARIABLE_STATEMENT" ||
		(item.kind === "JS_EXPORT" &&
			item.exportClause?.kind === "JS_VARIABLE_DECLARATION_CLAUSE")
	);
}

export const consecutiveDeclarations = defineRule({
	query: ast("JS_MODULE", "JS_FUNCTION_BODY", "JS_BLOCK_STATEMENT"),
	run(node) {
		const statements = node.kind === "JS_MODULE" ? node.items : node.statements;

		statements.forEach((current, index) => {
			const previous = statements[index - 1];

			if (!previous || blank(current)) {
				return;
			}

			if (
				index >= declarationLimit &&
				statements
					.slice(index - declarationLimit, index + 1)
					.every(
						(item, offset) => isVariable(item) && (!offset || !blank(item)),
					)
			) {
				registerDiagnostic(
					current,
					"error",
					"[spacing/consecutiveDeclarations] 連続する宣言は5文以内にしてください。",
				);
			}
		});
	},
});
