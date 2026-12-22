import { execFileSync } from "node:child_process";
import { executable } from "../runtime/executable";

interface Fact {
	file: string;
	kind: string;
	insert?: number;
	[key: string]: unknown;
}

interface Result {
	id: number;
	rule: string;
	message: string;
}

const maxBuffer = 67_108_864;

export function evaluate(facts: Fact[]) {
	const input = facts.map(({ file, insert, ...fields }, id) => ({
		...fields,
		id,
	}));
	const output = execFileSync(executable("policies"), [], {
		input: JSON.stringify(input),
		encoding: "utf8",
		maxBuffer,
	});
	const results: Result[] = JSON.parse(output);

	return results.map(({ id, rule, message }) => {
		const { file, insert } = facts[id];

		return { file, insert, rule, message };
	});
}
