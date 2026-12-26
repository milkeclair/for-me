import { existsSync } from "node:fs";
import type { Reporter } from "../../tooling/diagnostics/report";
import { load } from "./config/load";
import type { Engine } from "./config/read";
import { run } from "./engines/run";
import { deprecated } from "./rules/deprecated/api";
import { checks } from "./rules/registry";

const select = (options: { write: boolean; engines: Engine[] }) => {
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
};

export const check = (options: {
	output: Reporter;
	write: boolean;
	engines: Engine[];
}) => {
	const { settings, selected } = select(options);

	run({ settings, selected, rules: { checks, deprecated } }, options);
};
