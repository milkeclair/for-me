import type { Finding } from "../../config/report";
import { evaluate } from "../../policies/evaluate";
import { checks } from "./checks";
import type { Settings } from "./config/load";
import { diagnostics } from "./engines/compiler/diagnostics";
import { collect } from "./engines/compiler/facts/collect";
import { inspect } from "./engines/compiler/graph/inspect";
import { analyze } from "./engines/compiler/program";
import { deprecated } from "./rules/deprecated/api";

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

		if (!issues.length) {
			const graph = inspect(program, settings);
			issues.push(
				...lint,
				...evaluate(collect(graph), settings.roots.generated),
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
