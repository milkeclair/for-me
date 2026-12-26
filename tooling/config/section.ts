import { existsSync, readFileSync } from "node:fs";
import { record } from "./record";

export const sectionFor = (language: string) => {
	const config: unknown = existsSync("forme.json")
		? JSON.parse(readFileSync("forme.json", "utf8"))
		: {};

	if (!record(config)) {
		throw Error("forme.json はオブジェクトで指定してください。");
	}

	const section = config[language] === undefined ? {} : config[language];

	if (!record(section)) {
		throw Error(`${language} はオブジェクトで指定してください。`);
	}

	return { config, section };
};
