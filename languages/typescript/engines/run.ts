import type { Reporter } from "../../../tooling/diagnostics/report";
import { applyFixes } from "../../../tooling/policies/applyFixes";
import type { Settings } from "../config/load";
import { biome } from "./biome/check";
import { compiler, type Rules } from "./compiler";

export const run = (
	{
		settings,
		selected,
		rules,
	}: { rules: Rules; settings: Settings; selected: string[] },
	options: { output: Reporter; write: boolean },
) => {
	const { report } = options.output;
	const origin = { project: settings.project, levels: settings.levels };
	const hasBiome = selected.includes("biome");

	if (!selected.includes("compiler")) {
		report(
			{ ...origin, language: "typescript" },
			biome(options, settings.roots.generated),
		);

		return;
	}

	const inspect = (shouldWrite: boolean) => {
		const lint = hasBiome
			? biome({ write: shouldWrite }, settings.roots.generated)
			: [];

		return compiler(settings, {
			rules,
			lint,
			record: shouldWrite
				? undefined
				: (items) =>
						options.output.record(
							{ language: "typescript", project: settings.project },
							items,
						),
		}).filter((issue) => settings.levels.get(issue.rule) !== "off");
	};

	if (options.write) {
		applyFixes({
			directory: ".",
			minimumPasses: 1,
			inspect: () => inspect(true),
		});
	}

	report({ ...origin, language: "typescript" }, inspect(false));
};
