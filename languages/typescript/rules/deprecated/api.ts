import type { Program } from "typescript/sync";
import { diagnostics } from "../../engines/compiler/diagnostics";

export const deprecated = (program: Program) => {
	const suggestions = program.getSuggestionDiagnostics(
		program.getProject().parsedCommandLine.fileNames,
	);

	return diagnostics(suggestions.filter((item) => item.reportsDeprecated));
};
