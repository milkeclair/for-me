import type { SourceFile } from "typescript/ast";

export const lines = (source: SourceFile) => {
	return source.getLineStarts().length - Number(source.text.endsWith("\n"));
};
