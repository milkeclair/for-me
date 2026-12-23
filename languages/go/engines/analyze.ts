import type { Finding } from "../../../diagnostics/report";
import { evaluate } from "../../../policies/evaluate";
import type { Boundary } from "../../../policies/explain";
import { generated } from "../../../policies/generated";
import type { Review } from "../../../policies/operations";
import type { Fact } from "../../../policies/subject";
import type { Surface } from "../../../policies/surface";
import type { load } from "../config/load";
import { invoke } from "./invoke";

interface Analysis {
	surface: Surface;
	facts: (Fact["subject"] & { file: string; insert?: number; id: number })[];
	findings: Finding[];
}

export function analyze(
	cwd: string,
	settings: Pick<ReturnType<typeof load>, "options" | "levels"> & {
		review?: Omit<Review, "surface">;
		record?: (items: Boundary[]) => void;
	},
) {
	const output = invoke(cwd, { input: settings.options });
	const { facts, findings, surface }: Analysis = JSON.parse(output);

	const located = (facts ?? []).map(({ file, insert, ...subject }) => ({
		file,
		insert,
		subject,
	}));

	const outputs = settings.options.generated;
	const diagnostics = (findings ?? []).filter(
		({ file }) => !generated(file, outputs),
	);

	return [
		...diagnostics,
		...evaluate(located, {
			outputs,
			review: settings.review ? { ...settings.review, surface } : undefined,
			record: settings.record,
		}),
	].filter(({ rule }) => settings.levels.get(rule) !== "off");
}
