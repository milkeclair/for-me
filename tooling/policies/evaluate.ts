import { execFileSync } from "node:child_process";
import { closeSync, openSync, unlinkSync } from "node:fs";
import { executable } from "../runtime/executable";
import { temporary } from "../runtime/temporary";
import { coverage, type Outcome } from "./coverage";
import { type Boundary, type Decision, explain } from "./explain";
import { generated } from "./generated";
import type { Fact } from "./subject";
import { encodeReview, type Review } from "./surface";

interface Analysis {
	outcomes: Outcome[];
	organization: {
		file: string;
		message: string;
		rule: string;
		evidence: unknown;
	}[];
	diagnostics: Result[];
	layout: Decision[];
	decisions: Decision[];
	fileCycles: string[][];
}

interface Result {
	id: number;
	rule: string;
	message: string;
}

const cycleFinding = (path: string[]) => {
	const sources = path.slice(0, -1);

	return {
		file: path[0],
		rule: "modules/noCycle",
		message: `${path.join(" → ")} の循環依存があります。参照元 ${sources.join(", ")}`,
	};
};

const maxBuffer = 67_108_864;

export interface ReviewReport {
	items: Boundary[];
	separations: Review["separations"];
	coverage: ReturnType<typeof coverage>;
}

const summary = (
	review: Review,
	result: { items: Boundary[]; outcomes: Outcome[]; facts: Fact[] },
): ReviewReport => {
	return {
		items: result.items,
		separations: review.separations,
		coverage: coverage(review.surface, result),
	};
};

interface Context {
	outputs: string[];
	review?: Review;
	record?: (result: ReviewReport) => void;
}

const encode = (facts: Fact[], outputs: string[]) => {
	const input = [];

	for (const [id, { subject, file }] of facts.entries()) {
		input.push({
			...subject,
			id,
			sourceGenerated: outputs.length > 0 && generated(file, outputs),
		});
	}

	return input;
};

const finding = (fact: Fact, { rule, message }: Result) => {
	const { file, insert, subject } = fact;

	if (
		rule === "modules/noAncestorImport" &&
		(subject.kind === "fileImport" || subject.kind === "import")
	) {
		return {
			file,
			insert,
			rule,
			message: `${message} 参照先 ${subject.target || "."}`,
		};
	}

	if (subject.kind === "testGap") {
		const { before, after, reason } = subject;

		return {
			file,
			insert,
			rule,
			message,
			details: { evidence: { before, after, reason } },
		};
	}

	const label =
		subject.kind === "packageUsage" || subject.kind === "functionUsage"
			? `${subject.name} `
			: "";

	return { file, insert, rule, message: `${label}${message}` };
};

const invoke = (input: string) => {
	const binary = executable("policies");
	const args = ["--explain"];

	if (process.platform !== "darwin") {
		return execFileSync(binary, args, { input, encoding: "utf8", maxBuffer });
	}

	// macOS では大きな入力を同期パイプで渡すと送受信が互いに待つ場合がある。
	return temporary({ file: "review.json", content: input }, (path) => {
		const fd = openSync(path, "r");

		try {
			unlinkSync(path);

			return execFileSync(binary, args, {
				stdio: [fd, "pipe", "pipe"],
				encoding: "utf8",
				maxBuffer,
			});
		} finally {
			closeSync(fd);
		}
	});
};

export const evaluate = (
	facts: Fact[],
	{ outputs, review, record }: Context,
) => {
	const input = {
		facts: encode(facts, outputs),
		review: review ? encodeReview(review) : null,
	};
	const output = invoke(JSON.stringify(input));
	const {
		outcomes,
		organization,
		diagnostics,
		decisions,
		layout,
		fileCycles,
	}: Analysis = JSON.parse(output);
	const results = diagnostics.filter((issue) => issue.id < facts.length);

	const analysis = review
		? explain(review, {
				decisions,
				failed: new Set(
					diagnostics
						.filter((item) => item.rule === "modules/operationBoundary")
						.map((item) => item.id - facts.length),
				),
			})
		: undefined;

	if (analysis && review) {
		record?.(summary(review, { items: analysis.boundaries, outcomes, facts }));
	}

	const findings = results.map((result) => finding(facts[result.id], result));

	return [
		...findings,
		...layout.map(({ directory, errors }) => ({
			rule: "modules/directoryLevel",
			file: directory,
			message: errors.join("\n  "),
		})),
		...(analysis?.findings ?? []),
		...fileCycles.map(cycleFinding),
		...organization.map(({ evidence, ...issue }) => ({
			...issue,
			details: { evidence },
		})),
	];
};
