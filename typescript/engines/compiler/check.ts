import type { Settings } from "../../config/load";
import { deprecated } from "../../rules/deprecated/api";
import { unusedDependencies } from "../../rules/unused/dependencies";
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

		const checks = {
			"unused/files": unusedFiles,
			"unused/exports": unusedExports,
			"unused/dependencies": unusedDependencies,
		};
		const enabled = Object.entries(checks).filter(
			([key]) => settings.levels.get(key) !== "off",
		);

		if (!issues.length && enabled.length) {
			const graph = inspect(program, settings.entries);
			issues.push(...enabled.flatMap(([, rule]) => rule(graph)));
		}

		if (settings.levels.get("deprecated/api") !== "off") {
			issues.push(...deprecated(program));
		}

		return issues;
	});
}
