import { checkGo } from "../../languages/go/check";
import { checkLean } from "../../languages/lean/check";
import { check } from "../../languages/typescript/check";
import { sectionFor } from "../../tooling/config/section";
import { createReport, type Reporter } from "../../tooling/diagnostics/report";
import { targets } from "./targets";

export const runChecks = (args: string[]) => {
	const output = createReport(args.includes("--json"));

	try {
		inspect(
			args.filter((arg) => arg !== "--json"),
			output,
		);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		output.report({ language: "cli", project: "." }, [
			{ rule: "forme/check", file: "forme", message },
		]);
	} finally {
		output.flush();
	}
};

const defaultTypescript = (config: Record<string, unknown>) => {
	return (
		config.typescript !== undefined ||
		(config.go === undefined && config.lean === undefined)
	);
};

const inspect = (args: string[], output: Reporter) => {
	const write = args.includes("--write");
	const names = args.filter((arg) => arg !== "--write");
	const { typescript, templates, go, lean } = targets(names);

	if (templates.length) {
		throw Error("check の対象は typescript・go・lean の検査エンジンです。");
	}

	const { config } = sectionFor("go");

	const useDefaults = names.length === 0;

	if (typescript.length || (useDefaults && defaultTypescript(config))) {
		check({
			output,
			write,
			engines: names.includes("typescript") ? [] : typescript,
		});
	}

	if (go.length || (useDefaults && config.go)) {
		checkGo({ output, write, engines: names.includes("go") ? [] : go });
	}

	if (lean || (useDefaults && config.lean)) {
		checkLean(output, write);
	}
};
