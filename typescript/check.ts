import { existsSync } from "node:fs";
import { load } from "./config/load";
import type { Engine } from "./config/read";
import { report } from "./diagnostic";
import { biome } from "./engines/biome/check";
import { compiler } from "./engines/compiler/check";

export function check(options: { write: boolean; engines: Engine[] }) {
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

	if (selected.includes("biome")) {
		report(settings, biome(options));
	}

	if (selected.includes("compiler")) {
		report(settings, compiler(settings));
	}
}
