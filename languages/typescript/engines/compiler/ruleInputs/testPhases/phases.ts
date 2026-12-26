import { relative } from "node:path";
import type { Block, SourceFile, Statement } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import type { Fact } from "../../../../../../tooling/policies/subject";
import type { Graph } from "../../graph/inspect";
import type { FileIndex } from "../../references/indexFile";
import { action } from "./action";
import { boundary, type Marker } from "./boundary";
import { cases } from "./cases";
import { consumer } from "./consumer";

type Use = NonNullable<ReturnType<typeof consumer>>;

// 単独の呼び出しは、結果を受け取る末尾の列だけを対象にする。
// 先行するファイル書き込みなどを後の独立した検証に結びつけない。
const terminal = (use: Use, rest: (Use | undefined)[]) => {
	if (use.chained) {
		return (
			use.inline ||
			use.choices.length > 0 ||
			rest[0]?.chained === true ||
			rest.every(Boolean)
		);
	}

	if (!use.choices.length || use.inline) {
		return false;
	}

	return rest.every(
		(next) =>
			next &&
			(!next.hasInput ||
				(!next.inline &&
					next.choices.some((stmt) => use.choices.includes(stmt)))),
	);
};

const mark = (markers: Map<Statement, Marker>, use: Use) => {
	const [first] = use.choices;

	if (!first || use.inline || markers.get(first)?.confirmed) {
		return;
	}

	const confirmed = use.choices.length === 1;
	const reason = confirmed
		? "結果の生成元を1文に特定しました。"
		: "複数の生成元があり実行位置を特定できません。";
	markers.set(first, { phase: "act", confirmed, reason });
};

// 結果を後の入力に使う場合、途中の呼び出しだけで処理の終端とは決められない。
const reused = (
	use: Use,
	context: { block: Block; checker: Checker; index: number },
) => {
	if (!use.chained || use.inline || !use.choices.length) {
		return false;
	}

	const later = context.block.statements.slice(context.index + 1);

	return later.some((stmt) => {
		if (!is.isVariableStatement(stmt)) {
			return false;
		}

		const values = stmt.declarationList.declarations.flatMap((decl) =>
			decl.initializer ? [decl.initializer] : [],
		);
		const inputs = action(values, context);

		return inputs.choices.some((choice) => use.choices.includes(choice));
	});
};

const classify = (block: Block, checker: Checker) => {
	const markers = new Map<Statement, Marker>();
	const uses = block.statements.map((stmt) =>
		consumer(stmt, { block, checker }),
	);

	for (const [index, stmt] of block.statements.entries()) {
		const use = uses[index];

		if (!use) {
			continue;
		}

		const confirmed =
			(use.chained && uses[index - 1]?.chained === true) ||
			(terminal(use, uses.slice(index + 1)) &&
				!reused(use, { block, checker, index }));

		if (confirmed) {
			mark(markers, use);
		}

		if (!confirmed && !use.choices.length) {
			continue;
		}

		const reason = confirmed
			? "処理結果を使い、値を返さない呼び出しです。"
			: "準備と結果の利用を区別できません。";
		markers.set(stmt, { phase: "consume", confirmed, reason });
	}

	return markers;
};

const collectGap = (
	markers: Map<Statement, Marker>,
	pair: { previous?: Statement; stmt: Statement },
) => {
	const { stmt, previous } = pair;

	if (previous && cases(stmt) && cases(previous)) {
		return boundary(stmt, {
			previous,
			before: "testCase",
			marker: {
				phase: "testCase",
				confirmed: true,
				reason: "同じ階層に名前とコールバックを持つケースが並んでいます。",
			},
		});
	}

	const marker = markers.get(stmt);
	const prior = previous && markers.get(previous);
	const before = prior?.confirmed ? prior.phase : "arrange";

	if (marker && marker.phase !== before) {
		return boundary(stmt, { previous, before, marker });
	}
};

const inspect = (container: Block | SourceFile, checker: Checker): Fact[] => {
	const markers = is.isBlock(container)
		? classify(container, checker)
		: new Map<Statement, Marker>();
	const results: Fact[] = [];

	for (const [index, stmt] of container.statements.entries()) {
		const previous = container.statements[index - 1];
		const body = cases(stmt);

		if (body && is.isBlock(body)) {
			results.push(...inspect(body, checker));
		}

		if (is.isTryStatement(stmt) && is.isBlock(container)) {
			results.push(...inspect(stmt.tryBlock, checker));
		}

		if (!previous && markers.get(stmt)?.confirmed !== false) {
			continue;
		}

		const gap = collectGap(markers, { previous, stmt });

		if (gap) {
			results.push(gap);
		}
	}

	return results;
};

export const phases = (
	{ source, checker }: Pick<FileIndex, "source" | "checker">,
	roots: Pick<Graph["roots"], "tests" | "helpers">,
) => {
	const file = relative(process.cwd(), source.fileName);

	return roots.tests.has(file) || roots.helpers.has(file)
		? inspect(source, checker)
		: [];
};
