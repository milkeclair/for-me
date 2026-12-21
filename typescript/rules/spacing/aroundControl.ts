import type { JsAstNode } from "@biomejs/runtime/plugin";
import { requireBlank } from "./requireBlank.ts";

const control = new Set<JsAstNode["kind"]>([
	"JS_IF_STATEMENT",
	"JS_SWITCH_STATEMENT",
	"JS_FOR_STATEMENT",
	"JS_FOR_IN_STATEMENT",
	"JS_FOR_OF_STATEMENT",
	"JS_WHILE_STATEMENT",
	"JS_DO_WHILE_STATEMENT",
]);

export const aroundControl = requireBlank({
	when: ({ previous, current }) =>
		control.has(previous.kind) || control.has(current.kind),
	message: "[spacing/aroundControl] 分岐・ループの前後に空行を入れてください。",
});
