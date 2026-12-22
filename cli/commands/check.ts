import { sectionFor } from "../../config/section";
import { checkGo } from "../../languages/go/check";
import { check } from "../../languages/typescript/check";
import { targets } from "../targets";

export function runChecks(args: string[]) {
	const write = args.includes("--write");
	const names = args.filter((arg) => arg !== "--write");
	const { engines, templates, go } = targets(names);

	if (templates.length) {
		throw Error("check の対象は typescript と go の検査エンジンです。");
	}

	const { config } = sectionFor("go");

	if (engines.length || (!names.length && (!config.go || config.typescript))) {
		check({ write, engines: names.includes("typescript") ? [] : engines });
	}

	if (go.length || (!names.length && config.go)) {
		checkGo({ write, engines: names.includes("go") ? [] : go });
	}
}
