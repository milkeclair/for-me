import type { SourceFile } from "typescript/ast";

export function lines(source: SourceFile) {
	return source.getLineStarts().length - Number(source.text.endsWith("\n"));
}
