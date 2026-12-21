import { existsSync, readFileSync } from "node:fs";
import { record } from "./record";

export type Engine = "biome" | "compiler";

function validEngines(value: unknown): value is Engine[] {
	return (
		Array.isArray(value) &&
		value.length > 0 &&
		value.every((engine) => engine === "biome" || engine === "compiler")
	);
}

export function read() {
	const config: unknown = existsSync("forme.json")
		? JSON.parse(readFileSync("forme.json", "utf8"))
		: {};

	if (!record(config)) {
		throw Error("forme.json はオブジェクトで指定してください。");
	}

	const section = config.typescript === undefined ? {} : config.typescript;

	if (!record(section)) {
		throw Error("typescript はオブジェクトで指定してください。");
	}

	const engines: unknown = section.engines;

	if (engines !== undefined && !validEngines(engines)) {
		throw Error(
			"typescript.engines には biome または compiler を配列で指定してください。",
		);
	}

	return { config, section, engines };
}
