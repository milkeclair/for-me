import { existsSync } from "node:fs";
import type { Reporter } from "../../tooling/diagnostics/report";
import { applyFixes } from "../../tooling/policies/applyFixes";
import { compiler } from "./compiler";
import { load } from "./config/load";
import type { Engine } from "./config/read";
import { biome } from "./engines/biome/check";

function select(options: { write: boolean; engines: Engine[] }) {
	const settings = load();
	const enabled =
		settings.engines ??
		(existsSync(settings.project) || settings.project !== "tsconfig.json"
			? ["biome", "compiler"]
			: ["biome"]);
	const selected = options.engines.length ? options.engines : enabled;

	for (const engine of selected) {
		if (!enabled.includes(engine)) {
			throw Error(`forme add typescript/${engine} で導入してください。`);
		}
	}

	if (selected.includes("compiler") && !existsSync(settings.project)) {
		throw Error(
			`${settings.project} が見つかりません。typescript.project を確認してください。`,
		);
	}

	return { settings, selected };
}

export function check(options: {
	output: Reporter;
	write: boolean;
	engines: Engine[];
}) {
	const { settings, selected } = select(options);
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

	function inspect(shouldWrite: boolean) {
		const lint = hasBiome
			? biome({ write: shouldWrite }, settings.roots.generated)
			: [];

		return compiler(settings, {
			lint,
			record: shouldWrite
				? undefined
				: (items) =>
						options.output.record(
							{ language: "typescript", project: settings.project },
							items,
						),
		}).filter((issue) => settings.levels.get(issue.rule) !== "off");
	}

	if (options.write) {
		applyFixes({
			directory: ".",
			minimumPasses: 1,
			inspect: () => inspect(true),
		});
	}

	report({ ...origin, language: "typescript" }, inspect(false));
}
