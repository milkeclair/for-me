import type { Settings } from "../../config/load";
import { deprecated } from "../../rules/deprecated/api";
import { unusedExports } from "../../rules/unused/exports";
import { unusedFiles } from "../../rules/unused/files";
import { diagnostics } from "./diagnostics";
import { inspect } from "./graph/inspect";
import { analyze } from "./program";

export function compiler(settings: Settings) {
	return analyze(settings.project, (program) => {
		const issues = diagnostics([
			...program.getConfigFileParsingDiagnostics(),
			...program.getProgramDiagnostics(),
			...program.getGlobalDiagnostics(),
			...program.getSyntacticDiagnostics(),
			...program.getSemanticDiagnostics(),
		]);

		const rules = [unusedFiles, unusedExports];
		const enabled = ["unused/files", "unused/exports"].some(
			(rule) => settings.levels.get(rule) !== "off",
		);

		if (!issues.length && enabled) {
			const graph = inspect(program, settings.entries);
			issues.push(...rules.flatMap((rule) => rule(graph)));
		}

		if (settings.levels.get("deprecated/api") !== "off") {
			issues.push(...deprecated(program));
		}

		return issues;
	});
}
