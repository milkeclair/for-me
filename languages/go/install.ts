import { writeFileSync } from "node:fs";
import { checkPath } from "../../tooling/installation/checkPath";
import { executable } from "../../tooling/runtime/executable";
import { type Engine, load } from "./config/load";

export const install = (engines: Engine[], shouldUpdate: boolean) => {
	checkPath("forme.json");
	const { current, engines: installed } = load();
	const enabled = current.config.go === undefined ? [] : installed;

	if (shouldUpdate) {
		for (const name of enabled.filter((engine) => engines.includes(engine))) {
			executable(name);

			if (name === "analyzer") {
				executable("policies");
			}
		}

		return;
	}

	if (engines.every((name) => enabled.includes(name))) {
		return;
	}

	const go = {
		...current.section,
		engines: [...new Set([...enabled, ...engines])],
	};
	const config = { ...current.config, go };
	writeFileSync("forme.json", `${JSON.stringify(config, null, "\t")}\n`);
	console.log("設定", "forme.json");
};
