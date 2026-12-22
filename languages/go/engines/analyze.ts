import { execFileSync } from "node:child_process";
import type { Finding } from "../../../config/report";
import { evaluate } from "../../../policies/evaluate";
import { executable } from "../../../runtime/executable";
import type { load } from "../config/load";

interface Analysis {
	facts: Parameters<typeof evaluate>[0];
	findings: Finding[];
}

const maxBuffer = 134_217_728;

export function analyze(
	cwd: string,
	settings: Pick<ReturnType<typeof load>, "options" | "levels">,
) {
	const output = execFileSync(executable("analyzer"), [], {
		cwd,
		input: JSON.stringify(settings.options),
		encoding: "utf8",
		maxBuffer,
	});
	const { facts, findings }: Analysis = JSON.parse(output);

	return [...(findings ?? []), ...evaluate(facts ?? [])].filter(
		({ rule }) => settings.levels.get(rule) !== "off",
	);
}
