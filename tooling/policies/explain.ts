import { posix } from "node:path";
import type { Intent } from "../config/intent";
import type { Review } from "./surface";

type Basis =
	| "localUse"
	| "entry"
	| "group"
	| "selected"
	| "declared"
	| "missing"
	| "restricted"
	| "internalUse";

interface Reference {
	location: string;
	basis: Basis;
}

interface Exposure {
	name: string;
	location: string;
	users: Reference[];
}

export interface Boundary {
	directory: string;
	intent: Intent | null;
	functions: Exposure[];
}

export interface Decision {
	directory: string;
	functions: Exposure[];
	errors: string[];
}

const describe = (fn: Exposure) => {
	const callers = new Map<string, Set<string>>();

	for (const user of fn.users) {
		const files = callers.get(user.basis) ?? new Set<string>();
		files.add(user.location);
		callers.set(user.basis, files);
	}

	return [
		`  ${fn.name} (${fn.location})`,
		...[...callers].map(
			([basis, files]) => `    ← ${[...files].join(", ")} [${basis}]`,
		),
	];
};

const describeBoundary = (boundary: Boundary, errors: string[]) => {
	const consumers = new Set(
		boundary.functions.flatMap((fn) =>
			fn.users.map((user) =>
				posix.dirname(user.location.replaceAll("\\", "/")),
			),
		),
	);
	const details = [
		...errors,
		`公開関数 ${boundary.functions.length}件 / 利用元 ${consumers.size}ディレクトリ`,
		...boundary.functions.flatMap(describe),
		`設計意図: ${boundary.intent?.why ?? "未定義"}`,
	];

	return [
		{
			file: boundary.directory,
			rule: "modules/operationBoundary",
			message: details.join("\n  "),
		},
	];
};

export const explain = (
	review: Pick<Review, "intents">,
	results: { decisions: Decision[]; failed: Set<number> },
) => {
	const boundaries: Boundary[] = [];
	const findings = [];

	for (const [
		index,
		{ directory, functions, errors },
	] of results.decisions.entries()) {
		const boundary = {
			directory,
			functions,
			intent: review.intents.get(directory) ?? null,
		};
		boundaries.push(boundary);

		if (results.failed.has(index)) {
			findings.push(...describeBoundary(boundary, errors));
		}
	}

	return { boundaries, findings };
};
