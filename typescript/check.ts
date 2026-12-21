import { existsSync } from "node:fs";
import { load } from "./config/load";
import { report } from "./diagnostic";
import { biome } from "./engines/biome/check";
import { compiler } from "./engines/compiler/check";

export function check(options: { write: boolean }) {
	const settings = load();
	report(settings, biome(options));

	if (existsSync(settings.project) || settings.project !== "tsconfig.json") {
		report(settings, compiler(settings));
	}
}
