import {
	type AnyJsModuleItem,
	ast,
	defineRule,
	registerDiagnostic,
} from "@biomejs/runtime/plugin";
import { blank } from "./blank.ts";

type Gap = { previous: AnyJsModuleItem; current: AnyJsModuleItem };

export const requireBlank = (options: {
	when: (gap: Gap) => boolean;
	message: string;
}) => {
	return defineRule({
		query: ast("JS_MODULE", "JS_FUNCTION_BODY", "JS_BLOCK_STATEMENT"),
		run(node) {
			const statements =
				node.kind === "JS_MODULE" ? node.items : node.statements;

			statements.forEach((current, index) => {
				const previous = statements[index - 1];

				if (
					previous &&
					options.when({ previous, current }) &&
					!blank(current)
				) {
					registerDiagnostic(current, "error", options.message);
				}
			});
		},
	});
};
