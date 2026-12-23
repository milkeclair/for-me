import { execFileSync } from "node:child_process";
import { executable } from "../runtime/executable";
import { type Boundary, type Decision, explain } from "./explain";
import { generated } from "./generated";
import type { Fact } from "./subject";
import { encodeReview, type Review } from "./surface";

interface Result {
	id: number;
	rule: string;
	message: string;
}

function cycleFinding(path: string[]) {
	const sources = path.slice(0, -1);

	return {
		file: path[0],
		rule: "modules/noCycle",
		message: `${path.join(" → ")} の循環依存があります。参照元 ${sources.join(", ")}`,
	};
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
	const input = {
		facts: encode(facts, outputs),
		review: review ? encodeReview(review) : null,
	};
	const output = execFileSync(executable("policies"), ["--explain"], {
		input: JSON.stringify(input),
		encoding: "utf8",
		maxBuffer,
	});
	const {
		diagnostics,
		decisions,
		fileCycles,
	}: { diagnostics: Result[]; decisions: Decision[]; fileCycles: string[][] } =
		JSON.parse(output);
	const results = diagnostics.filter((issue) => issue.id < facts.length);

	const analysis = review
		? explain(review, {
				decisions,
				failed: new Set(
					diagnostics
						.filter((item) => item.rule === "modules/abstractionLevel")
						.map((item) => item.id - facts.length),
				),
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

	return [
		...findings,
		...(analysis?.findings ?? []),
		...fileCycles.map(cycleFinding),
	];
}
