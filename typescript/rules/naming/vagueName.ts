import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const vague = /^(data|state|obj|tmp|temp|foo|bar|baz|val|res|arr|str)$/;

export const vagueName = defineRule({
	query: ast("JS_IDENTIFIER_BINDING"),
	run(node) {
		if (node.parent?.kind === "JS_SHORTHAND_NAMED_IMPORT_SPECIFIER") {
			return;
		}

		const name = node.text;

		if ((name.length === 1 && !["x", "y"].includes(name)) || vague.test(name)) {
			registerDiagnostic(
				node,
				"error",
				"[naming/vagueName] 役割を表す具体的な名前を付けてください。",
			);
		}
	},
});
