import type { Finding } from "../../tooling/diagnostics/report";
import { evaluate } from "../../tooling/policies/evaluate";
import type { Boundary } from "../../tooling/policies/explain";
import type { Settings } from "./config/load";
import { diagnostics } from "./engines/compiler/diagnostics";
import { collect } from "./engines/compiler/facts/collect";
import { surface } from "./engines/compiler/facts/surface";
import { inspect } from "./engines/compiler/graph/inspect";
import { analyze } from "./engines/compiler/program";
import { deprecated } from "./rules/deprecated/api";
import { checks } from "./rules/registry";

export function compiler(
	settings: Omit<Settings, "engines">,
	{ lint, record }: { lint: Finding[]; record?: (items: Boundary[]) => void },
) {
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
				...evaluate(collect(graph), {
					outputs: settings.roots.generated,
					review:
						record && settings.levels.get("modules/operationBoundary") !== "off"
							? { ...settings.modules, surface: surface(graph) }
							: undefined,
					record,
				}),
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
