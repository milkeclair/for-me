import { sectionFor } from "../../../tooling/config/section";
export type Engine = "biome" | "compiler";

const validEngines = (value: unknown): value is Engine[] => {
	return (
		Array.isArray(value) &&
		value.length > 0 &&
		value.every((engine) => engine === "biome" || engine === "compiler")
	);
};

export const read = () => {
	const { config, section } = sectionFor("typescript");
	const engines: unknown = section.engines;

	if (engines !== undefined && !validEngines(engines)) {
		throw Error(
			"typescript.engines には biome または compiler を配列で指定してください。",
		);
	}

	return { config, section, engines };
};
