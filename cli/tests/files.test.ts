import { expect, test } from "bun:test";
import { run } from "./structure/project";

const rule = "files/mixedResponsibilities";
const operations = `
const decode = () => 1;
export const read = () => decode();
const encode = () => 2;
export const save = () => encode();
`;

test("別名のimportから異なる専用関数を持つ処理群を特定する", () => {
	const result = run({
		"main.ts": `import {read as load,save} from "./operations";
export const first = () => load();
export const second = () => save();`,
		"operations.ts": operations,
	});

	expect(result.diagnostics).toContainEqual(
		expect.objectContaining({ rule, file: "operations.ts" }),
	);
});

test("関数値の利用元が未確定ならエラーと区別する", () => {
	const result = run({
		"main.ts": `import {read,save} from "./operations";
export const first = () => [1].map(read);
export const second = () => save();`,
		"operations.ts": operations,
	});
	const report = result.coverage.find(
		(item: { rule: string }) => item.rule === rule,
	);

	expect(report.unknown).toContainEqual(
		expect.objectContaining({ location: "operations.ts" }),
	);
	expect(result.diagnostics).not.toContainEqual(
		expect.objectContaining({ rule }),
	);
});

test("同じ処理から両方を使う場合は分割を求めない", () => {
	const result = run({
		"main.ts": `import {read,save} from "./operations";
export const first = () => [read(),save()];`,
		"operations.ts": operations,
	});

	expect(result.diagnostics).not.toContainEqual(
		expect.objectContaining({ rule }),
	);
});

test("外部への呼び出しから元のファイルの別の宣言へ戻る経路を表示する", () => {
	const result = run({
		"main.ts": `import {step} from "./step";
export const start = () => step();
export const end = () => 1;`,
		"step.ts": `import * as api from "./main";
export const step = () => api.end();`,
	});

	expect(result.diagnostics).toContainEqual(
		expect.objectContaining({
			rule: "files/mixedLevels",
			file: "main.ts",
			message: expect.stringContaining("start → step → end"),
		}),
	);
});
