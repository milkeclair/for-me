import { posix } from "node:path";
import type { Intent } from "../config/intent";
import type { Review } from "./operations";

type Basis =
	| "localUse"
	| "entry"
	| "group"
	| "selected"
	| "declared"
	| "missing"
	| "restricted"
	| "internalUse";

export interface Decision {
	id: number;
	bases: Basis[];
}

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

function restrictions(boundary: Boundary) {
	const { functions, intent } = boundary;
	const errors = [];

	if (intent && !functions.length) {
		return [
			"本番の公開関数がありません。ディレクトリまたは不要になった設定を確認してください。",
		];
	}

	for (const name of intent?.api ?? []) {
		if (functions.filter((fn) => fn.name === name).length !== 1) {
			errors.push(`api の ${name} を一意に解決できません。`);
		}
	}

	const users = functions.flatMap((fn) => fn.users);

	if (
		intent &&
		!users.some(
			(user) => user.basis === "declared" || user.basis === "restricted",
		) &&
		intent.api === undefined
	) {
		errors.push(
			"設計意図が必要な参照がありません。不要な設定を削除してください。",
		);
	}

	return errors;
}

function describe(fn: Exposure) {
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
}

function describeBoundary(boundary: Boundary, hasViolation: boolean) {
	const errors = restrictions(boundary);

	if (!hasViolation && !errors.length) {
		return [];
	}

	const reasons = new Set(
		boundary.functions.flatMap((fn) => fn.users.map((user) => user.basis)),
	);

	if (reasons.has("internalUse")) {
		errors.push(
			"独立して選択される操作を経由せず、その内部実装を参照しています。",
		);
	}

	if (reasons.has("restricted")) {
		errors.push("api の公開範囲外から関数を利用しています。");
	}

	if (reasons.has("missing")) {
		errors.push(
			"分離の根拠が不足しています。利用元にまとめるか、modules.boundaries に why を指定してください。",
		);
	}

	if (!errors.length) {
		throw Error("境界違反の判定根拠を取得できません。");
	}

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
			rule: "modules/abstractionLevel",
			message: details.join("\n  "),
		},
	];
}

export function explain(
	review: Review,
	results: {
		decisions: Decision[];
		subjects: { target: string; sources: string[] }[];
		offset: number;
		failed: Set<number>;
	},
) {
	const grouped = new Map<string, Boundary>();
	const violations = new Set<string>();

	for (const [directory, intent] of review.intents) {
		grouped.set(directory, { directory, intent, functions: [] });
	}

	for (const { id, bases } of results.decisions) {
		const index = id - results.offset;
		const { target: directory, sources } = results.subjects[index];
		const { name, location, users } = review.surface.functions[index];

		if (results.failed.has(id)) {
			violations.add(directory);
		}

		const group = grouped.get(directory) ?? {
			directory,
			intent: null,
			functions: [],
		};

		group.functions.push({
			name,
			location,
			users: users.flatMap((position, index) =>
				sources[index] === directory
					? []
					: [{ location: position, basis: bases[index] }],
			),
		});
		grouped.set(directory, group);
	}

	const boundaries = [...grouped.values()].filter(
		(group) => group.intent || group.functions.some((fn) => fn.users.length),
	);

	return {
		boundaries,
		findings: boundaries.flatMap((item) =>
			describeBoundary(item, violations.has(item.directory)),
		),
	};
}
