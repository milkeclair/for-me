import { execFileSync } from "node:child_process";
import { executable } from "../runtime/executable";
import { type Boundary, type Decision, explain } from "./explain";
import { generated } from "./generated";
import { operations, type Review } from "./operations";
import type { Fact } from "./subject";

interface Result {
	id: number;
	rule: string;
	message: string;
}

const maxBuffer = 67_108_864;

interface Context {
	outputs: string[];
	review?: Review;
	record?: (boundaries: Boundary[]) => void;
}

function encode(facts: Fact[], outputs: string[]) {
	const input = [];

	for (const [id, { subject, file }] of facts.entries()) {
		input.push({
			...subject,
			id,
			sourceGenerated: outputs.length > 0 && generated(file, outputs),
		});
	}

	return input;
}

export function evaluate(facts: Fact[], { outputs, review, record }: Context) {
	const subjects = review ? operations(review) : [];
	const input: object[] = encode(facts, outputs);

	for (const subject of subjects) {
		input.push({ ...subject, id: input.length, sourceGenerated: false });
	}

	const output = execFileSync(executable("policies"), ["--explain"], {
		input: JSON.stringify(input),
		encoding: "utf8",
		maxBuffer,
	});
	const {
		diagnostics,
		decisions,
	}: { diagnostics: Result[]; decisions: Decision[] } = JSON.parse(output);
	const results = diagnostics.filter((issue) => issue.id < facts.length);

	const analysis = review
		? explain(review, {
				decisions,
				subjects,
				failed: new Set(
					diagnostics
						.filter((item) => item.rule === "modules/abstractionLevel")
						.map((item) => item.id),
				),
				offset: facts.length,
			})
		: undefined;

	if (analysis) {
		record?.(analysis.boundaries);
	}

	const findings = results.map(({ id, rule, message }) => {
		const { file, insert, subject } = facts[id];
		const label =
			subject.kind === "packageUsage" || subject.kind === "functionUsage"
				? `${subject.name} `
				: "";

		return { file, insert, rule, message: `${label}${message}` };
	});

	return [...findings, ...(analysis?.findings ?? [])];
}
