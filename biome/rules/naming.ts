import {
	ast,
	defineRule,
	type JsAstNode,
	registerDiagnostic,
} from "@biomejs/runtime/plugin";

const wordLimit = 3;
const vague = /^(data|state|obj|tmp|temp|foo|bar|baz|val|res|arr|str)$/;
const word = /[A-Z]+(?=[A-Z][a-z]|[^A-Za-z]|$)|[A-Z]?[a-z]+/g;

function checkName(node: JsAstNode) {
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
		registerDiagnostic(node, "error", "識別子は3単語以内にしてください。");
	}

	if (member || node.kind === "TS_IDENTIFIER_BINDING") {
		return;
	}

	if ((name.length === 1 && !["x", "y"].includes(name)) || vague.test(name)) {
		registerDiagnostic(
			node,
			"error",
			"役割を表す具体的な名前を付けてください。",
		);
	}
}

const prefix = /^(is|has|can|should|will|did|was|needs)[A-Z]/;

export const naming = defineRule({
	query: ast(
		"JS_IDENTIFIER_BINDING",
		"TS_IDENTIFIER_BINDING",
		"JS_LITERAL_MEMBER_NAME",
		"JS_VARIABLE_DECLARATOR",
		"JS_FORMAL_PARAMETER",
	),
	run(node) {
		if (
			node.kind !== "JS_VARIABLE_DECLARATOR" &&
			node.kind !== "JS_FORMAL_PARAMETER"
		) {
			return checkName(node);
		}

		const binding =
			node.kind === "JS_VARIABLE_DECLARATOR" ? node.id : node.binding;
		const annotation =
			node.kind === "JS_VARIABLE_DECLARATOR"
				? node.variableAnnotation
				: node.typeAnnotation;
		const boolean =
			annotation?.kind === "TS_TYPE_ANNOTATION"
				? annotation.ty?.kind === "TS_BOOLEAN_TYPE"
				: node.initializer?.expression?.kind ===
					"JS_BOOLEAN_LITERAL_EXPRESSION";

		if (
			boolean &&
			binding?.kind === "JS_IDENTIFIER_BINDING" &&
			!prefix.test(binding.text)
		) {
			registerDiagnostic(
				binding,
				"error",
				"真偽値には is、has、can、should などの接頭辞を付けてください。",
			);
		}
	},
});
