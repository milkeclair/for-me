import { readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { temporary } from "../../../tooling/runtime/temporary";

const root =
	basename(import.meta.dirname) === "dist"
		? resolve(import.meta.dirname, "../languages/go/engines")
		: import.meta.dirname;
const config = resolve(root, "golangci/config.yml");

export const configure = <T>(outputs: string[], run: (path: string) => T) => {
	if (!outputs.length) {
		return run(config);
	}

	const patterns = outputs.map((path) => {
		const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

		return `^${escaped}${path.endsWith("/") ? "" : "$"}`;
	});

	const paths = JSON.stringify(patterns);
	const content = readFileSync(config, "utf8").replaceAll(
		"    generated: disable",
		`    generated: disable\n    paths: ${paths}`,
	);

	return temporary({ file: "golangci.yml", content }, run);
};
