import type { Finding } from "../../../config/report";
import { evaluate } from "../../../policies/evaluate";
import { generated } from "../../../policies/generated";
import type { Fact } from "../../../policies/subject";
import type { load } from "../config/load";
import { invoke } from "./invoke";

interface Analysis {
	facts: (Fact["subject"] & { file: string; insert?: number; id: number })[];
	findings: Finding[];
}

export function analyze(
	cwd: string,
	settings: Pick<ReturnType<typeof load>, "options" | "levels">,
) {
	const output = invoke(cwd, { input: settings.options });
	const { facts, findings }: Analysis = JSON.parse(output);

	const located = (facts ?? []).map(({ file, insert, ...subject }) => ({
		file,
		insert,
		subject,
	}));

	const outputs = settings.options.generated;
	const diagnostics = (findings ?? []).filter(
		({ file }) => !generated(file, outputs),
	);

	return [...diagnostics, ...evaluate(located, outputs)].filter(
		({ rule }) => settings.levels.get(rule) !== "off",
	);
}
