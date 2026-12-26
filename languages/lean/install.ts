import { writeFileSync } from "node:fs";
import { sectionFor } from "../../tooling/config/section";
import { checkPath } from "../../tooling/installation/checkPath";

export const installLean = () => {
	checkPath("forme.json");
	const { config } = sectionFor("lean");

	if (config.lean !== undefined) {
		return;
	}

	const lean = { projects: ["."] };
	writeFileSync(
		"forme.json",
		`${JSON.stringify({ ...config, lean }, null, "\t")}\n`,
	);
	console.log("設定", "forme.json");
};
