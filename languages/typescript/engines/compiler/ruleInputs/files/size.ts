import { relative } from "node:path";
import type { SourceFile } from "typescript/ast";
import type { Fact } from "../../../../../../tooling/policies/subject";
import { lines } from "./lines";

export const size = (source: SourceFile): Fact => {
	return {
		file: relative(process.cwd(), source.fileName),
		subject: { kind: "file", lines: lines(source) },
	};
};
