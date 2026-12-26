import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { temporary } from "../../../../tooling/runtime/temporary";

export const configure = <T>(outputs: string[], run: (args: string[]) => T) => {
	if (!outputs.length) {
		return run([]);
	}

	const base = ["biome.json", "biome.jsonc"].find((file) => existsSync(file));
	const includes = outputs.map((path) =>
		path.endsWith("/") ? `${path}**` : path,
	);
	includes.push(".forme-config-*/config.json");

	const disabled = { enabled: false };
	const overrides = [
		{ includes, formatter: disabled, linter: disabled, assist: disabled },
	];
	const content = JSON.stringify({
		extends: base ? [resolve(base)] : [],
		overrides,
	});

	return temporary(
		{ file: "config.json", directory: process.cwd(), content },
		(path) => run([`--config-path=${path}`]),
	);
};
