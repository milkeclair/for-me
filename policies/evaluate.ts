import { execFileSync } from "node:child_process";
import { executable } from "../runtime/executable";
import { generated } from "./generated";
import type { Fact } from "./subject";

interface Result {
	id: number;
	rule: string;
	message: string;
}

const maxBuffer = 67_108_864;

export function evaluate(facts: Fact[], outputs: string[]) {
	const input = [];

	for (const [id, { subject, file }] of facts.entries()) {
		input.push({
			...subject,
			id,
			sourceGenerated: outputs.length > 0 && generated(file, outputs),
		});
	}

	const output = execFileSync(executable("policies"), [], {
		input: JSON.stringify(input),
		encoding: "utf8",
		maxBuffer,
	});
	const results: Result[] = JSON.parse(output);

	return results.map(({ id, rule, message }) => {
		const { file, insert, subject } = facts[id];
		const label =
			subject.kind === "packageUsage" || subject.kind === "functionUsage"
				? `${subject.name} `
				: "";

		return { file, insert, rule, message: `${label}${message}` };
	});
}
