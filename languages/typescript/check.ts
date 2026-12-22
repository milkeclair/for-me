import { existsSync } from "node:fs";
import { report } from "../../config/report";
import { fixSpacing } from "../../policies/fixSpacing";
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

const maxPasses = 3;

export function check(options: { write: boolean; engines: Engine[] }) {
	const { settings, selected } = select(options);
	const hasBiome = selected.includes("biome");

	if (!selected.includes("compiler")) {
		report(settings, biome(options));

		return;
	}

	function inspect(shouldWrite: boolean) {
		const lint = hasBiome ? biome({ write: shouldWrite }) : [];

		return compiler(settings, lint).filter(
			(issue) => settings.levels.get(issue.rule) !== "off",
		);
	}

	function pass(remaining: number): ReturnType<typeof inspect> {
		const findings = inspect(remaining > 0);

		if (remaining && fixSpacing(findings)) {
			return pass(remaining - 1);
		}

		return findings;
	}

	report(settings, pass(options.write ? maxPasses : 0));
}
