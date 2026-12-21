import type { Settings } from "../../config/load";
import { deprecated } from "../../rules/deprecated/api";
import { diagnostics } from "./diagnostics";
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

		if (settings.levels.get("deprecated/api") !== "off") {
			issues.push(...deprecated(program));
		}

		return issues;
	});
}
