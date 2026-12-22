import { requireBlank } from "./requireBlank.ts";

export const beforeReturn = requireBlank({
	when: ({ current }) => current.kind === "JS_RETURN_STATEMENT",
	message: "[spacing/beforeReturn] return の前に空行を入れてください。",
});
