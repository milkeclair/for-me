import { existsSync, readFileSync } from "node:fs";
import { checkPath } from "../../tooling/installation/checkPath";

const preset = "@milkeclair/forme/biome";

const readConfig = (file: string) => {
	const source = readFileSync(file, "utf8");

	try {
		const config: unknown = JSON.parse(source);

		if (config && typeof config === "object" && !Array.isArray(config)) {
			return config;
		}

		throw Error(`${file} のルートにオブジェクトを指定してください。`);
	} catch (error) {
		if (!(error instanceof SyntaxError)) {
			throw error;
		}

		console.warn(
			`${file} を保持しました。JSON の構文を確認し、extends 配列に "${preset}" を追加してください。`,
		);

		return;
	}
};

export const merge = () => {
	const files = ["biome.json", "biome.jsonc"].filter((file) =>
		existsSync(file),
	);

	if (files.length > 1) {
		throw Error("biome.json と biome.jsonc の両方があります。");
	}

	const file = files[0] ?? "biome.json";
	checkPath(file);

	const config = files.length ? readConfig(file) : {};

	if (!config) {
		return { file };
	}

	const presets = "extends" in config ? config.extends : [];

	if (
		!Array.isArray(presets) ||
		!presets.every((entry) => typeof entry === "string")
	) {
		throw Error("extends に文字列の配列を指定してください。");
	}

	if (presets.includes(preset)) {
		return { file };
	}

	const merged = { ...config, extends: [...presets, preset] };

	return { file, content: `${JSON.stringify(merged, null, "\t")}\n` };
};
