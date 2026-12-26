import { posix } from "node:path";
import type { Fact } from "./subject";
import type { Surface } from "./surface";

export interface Outcome {
	location: string;
	status: "valid" | "violation" | "unknown" | "excluded";
	reason?: string;
}

const measured = (rule: string, sample: { unit: string; total: number }) => {
	return { rule, ...sample, checked: sample.total, unknown: [] };
};

const returns = (outcomes: Outcome[]) => {
	const unknown = outcomes
		.filter((item) => item.status === "unknown")
		.map(({ location, reason }) => ({ location, reason }));
	const excluded = outcomes.filter((item) => item.status === "excluded").length;
	const total = outcomes.length;

	return {
		checked: total - unknown.length - excluded,
		unknown,
		excluded,
		outcomes,
	};
};

const boundaries = (facts: Fact[], kind: "cases" | "phases") => {
	const results = facts.flatMap(({ file, subject }) => {
		if (
			subject.kind !== "testGap" ||
			(subject.after === "testCase") !== (kind === "cases")
		) {
			return [];
		}

		const { before, after, confirmed, reason } = subject;

		return [
			{
				location: file,
				before,
				after,
				status: confirmed ? "confirmed" : "unknown",
				reason,
			},
		];
	});
	const unknown = results.filter((item) => item.status === "unknown");

	return {
		total: results.length,
		checked: results.length - unknown.length,
		unknown,
		outcomes: results,
	};
};

export interface OrganizationIssue {
	unknown?: boolean;
	file: string;
	rule: string;
	message: string;
	evidence: unknown;
}

const fileCoverage = (total: number, items: OrganizationIssue[]) =>
	["files/mixedLevels", "files/mixedResponsibilities"].map((rule) => {
		const unknown = items
			.filter((item) => item.rule === rule)
			.map((item) => ({
				location: item.file,
				reason: item.message,
				evidence: item.evidence,
			}));

		return {
			rule,
			unit: "file",
			total,
			checked: total - unknown.length,
			unknown,
		};
	});

// 件数は各解析器が共通判定に渡した入力の単位で示す。
export const coverage = (
	{ inventory, files }: Pick<Surface, "inventory" | "files">,
	{
		outcomes,
		facts,
		uncertain,
	}: { outcomes: Outcome[]; facts: Fact[]; uncertain: OrganizationIssue[] },
) => {
	if (!inventory) {
		return [];
	}

	const { slots } = inventory;
	const directories = new Set(
		inventory.files.map((file) => posix.dirname(file)),
	);
	const sample = { unit: "directory", total: directories.size };
	const links = [...files, ...inventory.scope.tests].reduce(
		(total, file) => total + file.links.length,
		0,
	);

	return [
		{
			rule: "functions/mixedAggregation",
			unit: "return",
			total: outcomes.length,
			...returns(outcomes),
		},
		{
			rule: "spacing/testPhases",
			unit: "boundary",
			...boundaries(facts, "phases"),
		},
		{
			rule: "spacing/betweenTestCases",
			unit: "boundary",
			...boundaries(facts, "cases"),
		},
		...(inventory.scope.calls
			? fileCoverage(inventory.files.length, uncertain)
			: []),
		measured("modules/directoryWidth", sample),
		measured("modules/repeatedPrefix", sample),
		measured("modules/mixedOwnership", sample),
		measured("modules/scatteredUse", {
			unit: "resolvedSlot",
			total: slots.length,
		}),
		measured("modules/exposedImplementation", {
			unit: "resolvedLink",
			total: links,
		}),
	];
};
