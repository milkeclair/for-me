import { sectionFor } from "../../config/section";
import { checkGo } from "../../languages/go/check";
import { check } from "../../languages/typescript/check";
import { targets } from "../targets";

export function runChecks(args: string[]) {
	const write = args.includes("--write");
	const names = args.filter((arg) => arg !== "--write");
	const { typescript, templates, go } = targets(names);

	if (templates.length) {
		throw Error("check の対象は typescript と go の検査エンジンです。");
	}

	const { config } = sectionFor("go");

	const useDefaults = names.length === 0;
	const defaultTypescript =
		useDefaults && (config.typescript !== undefined || config.go === undefined);

	if (typescript.length || defaultTypescript) {
		check({ write, engines: names.includes("typescript") ? [] : typescript });
	}

	if (go.length || (useDefaults && config.go)) {
		checkGo({ write, engines: names.includes("go") ? [] : go });
	}
}
