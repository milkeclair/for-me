import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const wordLimit = 3;
const word = /[A-Z]+(?=[A-Z][a-z]|[^A-Za-z]|$)|[A-Z]?[a-z]+/g;

export const wordCount = defineRule({
	query: ast(
		"JS_IDENTIFIER_BINDING",
		"TS_IDENTIFIER_BINDING",
		"JS_LITERAL_MEMBER_NAME",
	),
	run(node) {
		const name = node.text;
		const member = node.kind === "JS_LITERAL_MEMBER_NAME";

		// 外部の契約で決まるキーと、別名を付けずに取り込んだ名前は宣言元に従う。
		if (
			node.parent?.kind === "JS_SHORTHAND_NAMED_IMPORT_SPECIFIER" ||
			(member &&
				/^(["']|WEB_EXT_API_KEY$|WEB_EXT_API_SECRET$|getBoundingClientRect$)/.test(
					name,
				))
		) {
			return;
		}

		if ((name.match(word)?.length ?? 0) > wordLimit) {
			registerDiagnostic(
				node,
				"error",
				"[naming/wordCount] 識別子は3単語以内にしてください。",
			);
		}
	},
});
