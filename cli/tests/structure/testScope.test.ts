import { expect, test } from "bun:test";
import { run } from "./project";

const mixed = `interface Item {value:number}
function amount(){return 1}
function first():Item{return {value:1}}
function second():Item{return {value:2}}
export function list(){return [first(),second(),{value:amount()}]}`;

test("テスト本体と補助ファイルも集約を検査する", () => {
	const targets = [
		"a.test.ts",
		"b.spec.ts",
		"tests/setup.ts",
		"__tests__/sample.ts",
	];
	const sources = Object.fromEntries(targets.map((path) => [path, mixed]));

	const { diagnostics } = run({ "main.ts": "export {};", ...sources });
	const results = diagnostics.filter(
		(item: { rule: string }) => item.rule === "functions/mixedAggregation",
	);

	expect(
		results.map((item: { file: string }) => item.file.split(":")[0]).sort(),
	).toEqual(targets.sort());
});

test("同じ親にあるテスト入口ごとの専用実装と、連携する接頭辞を検出する", () => {
	const { diagnostics } = run({
		"main.ts": "export {};",
		"tests/a.test.ts": 'import "./userRead";import "./userWrite"',
		"tests/b.spec.ts": 'import "./left";import "./right"',
		"tests/userRead.ts": 'import "./userReset"',
		"tests/userWrite.ts": "export {};",
		"tests/userReset.ts": "export {};",
		"tests/left.ts": "export {};",
		"tests/right.ts": "export {};",
	});

	expect(diagnostics).toContainEqual(
		expect.objectContaining({ rule: "modules/mixedOwnership", file: "tests" }),
	);
	expect(diagnostics).toContainEqual(
		expect.objectContaining({ rule: "modules/repeatedPrefix", file: "tests" }),
	);
});

test("テスト専用の入口と内部実装の同時利用だけを報告する", () => {
	const { diagnostics } = run({
		"main.ts": 'import {run} from "./src/run";run()',
		"src/run.ts":
			'import {part} from "./part";export function run(){return part()}',
		"src/part.ts": "export function part(){return 1}",
		"tests/lib/run.ts":
			'import {part} from "./part";export function run(){return part()}',
		"tests/lib/part.ts": "export function part(){return 1}",
		"tests/direct.test.ts":
			'import {run} from "./lib/run";import {part} from "./lib/part";run()+part()',
		"tests/other.test.ts": 'import {run} from "./lib/run";run()',
		"tests/api.test.ts":
			'import {run} from "../src/run";import {part} from "../src/part";run()+part()',
	});

	expect(
		diagnostics.filter(
			(item: { rule: string }) => item.rule === "modules/exposedImplementation",
		),
	).toEqual([
		expect.objectContaining({
			file: expect.stringContaining("tests/lib/part.ts"),
		}),
	]);
});

test("テスト内の分散利用は独立した2組を検出する", () => {
	const fixture = {
		"main.ts": "export {};",
		"tests/a.test.ts":
			'import {light} from "./light/a";import {dark} from "./dark/a";export const items=[{color:light},{color:dark}]',
		"tests/b.test.ts":
			'import {light} from "./light/b";import {dark} from "./dark/b";export const items=[{color:light},{color:dark}]',
		"tests/light/a.ts": 'export const light="white"',
		"tests/light/b.ts": 'export const light="gray"',
		"tests/dark/a.ts": 'export const dark="black"',
		"tests/dark/b.ts": 'export const dark="navy"',
	};

	const rule = "modules/scatteredUse";

	const result = run(fixture);

	expect(result.diagnostics).toContainEqual(expect.objectContaining({ rule }));

	const single = run({ ...fixture, "tests/b.test.ts": "export {};" });

	expect(single.diagnostics).not.toContainEqual(
		expect.objectContaining({ rule }),
	);
});
