import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

export const milliseconds = defineRule({
	query: ast("JS_CALL_EXPRESSION"),
	run(node) {
		const delay = node.arguments?.args[1];

		if (
			!delay ||
			!/^(?:(?:window|globalThis)\.)?set(?:Timeout|Interval)$/.test(
				node.callee?.text ?? "",
			)
		) {
			return;
		}

		if (
			(delay.kind === "JS_IDENTIFIER_EXPRESSION" ||
				delay.kind === "JS_STATIC_MEMBER_EXPRESSION") &&
			!/(?:Ms|_MS)$/.test(delay.text)
		) {
			registerDiagnostic(
				delay,
				"error",
				"[units/milliseconds] タイマーの待ち時間には単位 Ms または _MS を付けてください。",
			);
		}
	},
});
