import type { Settings } from "../../config/load";
import type { Finding } from "../../diagnostic";
import { deprecated } from "../../rules/deprecated/api";
import { checks } from "./checks";
import { diagnostics } from "./diagnostics";
import { inspect } from "./graph/inspect";
import { analyze } from "./program";
import { callbacks } from "./references/callbacks";

export function compiler(settings: Omit<Settings, "engines">, lint: Finding[]) {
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
			issues.push(
				...callbacks(graph, lint),
				...enabled.flatMap(([, rule]) => rule(graph)),
			);
		} else {
			issues.push(...lint);
		}

		if (settings.levels.get("deprecated/api") !== "off") {
			issues.push(...deprecated(program));
		}

		return issues;
	});
}
