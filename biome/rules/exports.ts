import type { AnyJsExportClause, JsModule } from "@biomejs/runtime/plugin";
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

function valueCount(clause: AnyJsExportClause | undefined) {
	if (
		!clause ||
		("typeToken" in clause && clause.typeToken) ||
		/^TS_(TYPE_ALIAS|INTERFACE|DECLARE)/.test(clause.kind)
	) {
		return 0;
	}

	if (
		clause.kind === "JS_EXPORT_NAMED_FROM_CLAUSE" &&
		clause.specifiers.some(
			(entry) => !entry.typeToken && entry.text !== "default",
		)
	) {
		registerDiagnostic(
			clause,
			"error",
			"名前付きの値は再 export せず定義元から読み込んでください。",
		);
	}

	if ("specifiers" in clause) {
		return clause.specifiers.filter((entry) => !entry.typeToken).length;
	}

	if (clause.kind === "JS_EXPORT_FROM_CLAUSE") {
		registerDiagnostic(clause, "error", "公開する値を1つ明示してください。");

		return 0;
	}

	if (clause.kind !== "JS_VARIABLE_DECLARATION_CLAUSE") {
		return 1;
	}

	const entries = clause.declaration?.declarators;

	if (entries?.some((entry) => entry.id?.kind !== "JS_IDENTIFIER_BINDING")) {
		registerDiagnostic(clause, "error", "公開する値を1つ明示してください。");

		return 0;
	}

	return entries?.length ?? 1;
}

function checkModule(node: JsModule) {
	const exports = node.items.filter((item) => item.kind === "JS_EXPORT");
	const count = exports.reduce(
		(sum, item) => sum + valueCount(item.exportClause),
		0,
	);

	if (count > 1) {
		registerDiagnostic(
			exports[exports.length - 1],
			"error",
			"値の export は1ファイル1つまでです。",
		);
	}
}

export const checkExports = defineRule({
	query: ast("JS_MODULE"),
	run: checkModule,
});
