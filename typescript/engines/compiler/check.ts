import type { Settings } from "../../config/load";
import { deprecated } from "../../rules/deprecated/api";
import { checks } from "./checks";
import { diagnostics } from "./diagnostics";
import { inspect } from "./graph/inspect";
import { analyze } from "./program";

export function compiler(settings: Omit<Settings, "engines">) {
	return analyze(settings.project, (program) => {
		const issues = diagnostics([
			...program.getConfigFileParsingDiagnostics(),
			...program.getProgramDiagnostics(),
			...program.getGlobalDiagnostics(),
			...program.getSyntacticDiagnostics(),
			...program.getSemanticDiagnostics(),
		]);

		const enabled = Object.entries(checks).filter(
			([key]) => settings.levels.get(key) !== "off",
		);

		if (!issues.length && enabled.length) {
			const graph = inspect(program, settings);
			issues.push(...enabled.flatMap(([, rule]) => rule(graph)));
		}

		if (settings.levels.get("deprecated/api") !== "off") {
			issues.push(...deprecated(program));
		}

		return issues;
	});
}
