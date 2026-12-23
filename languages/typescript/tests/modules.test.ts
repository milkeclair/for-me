import { expect, test } from "bun:test";
import { project } from "./project";

const modules = { groups: ["features", "ui"] };

test("内部への参照とファイルに閉路がないモジュール循環を検出する", () => {
	const { logs } = project(
		{
			"main.ts": 'import "./features/a/run";import "./features/b/run";',
			"features/a/run.ts": 'import "../b/internal/view";',
			"features/a/model.ts": "export {};",
			"features/b/run.ts": 'import "../a/model";',
			"features/b/internal/view.ts": "export {};",
			"features/b/contracts.ts": "export const invalid=1;",
		},
		{ modules },
	);
	expect(logs).toContain("modules/privateImport");
	expect(logs).toContain("modules/noCycle");
	expect(logs).toContain("modules/typeOnlyContract");
});

test("同じモジュール内と型だけの循環を許可する", () => {
	const { logs, code } = project(
		{
			"main.ts": 'import "./features/a/view";',
			"features/a/view.ts":
				'import "./internal/part";import "../b/contracts"; export type Key=string;',
			"features/a/internal/part.ts": "export {};",
			"features/b/contracts.ts":
				'import {type Key} from "../a/view";type Entry=Key;',
		},
		{ modules },
	);
	expect(code, logs).toBe(0);
});

test("グループ未指定でも実行時のファイル循環を検出する", () => {
	const { logs } = project({
		"main.ts": 'import "./other";',
		"other.ts": 'import "./main";',
	});
	expect(logs).toContain("modules/noCycle");
	expect(logs).toMatch(
		/(main.ts → other.ts → main.ts|other.ts → main.ts → other.ts)/,
	);
});

test("公開範囲を指定しても未使用のファイルとexportを検査する", () => {
	const { logs } = project(
		{
			"main.ts":
				'import { read } from "./lib/deep/api";read();import "./lib/deep/private";',
			"lib/deep/api.ts":
				"export function read(){}\n\nexport function spare(){}",
			"lib/deep/private.ts": "export {};",
			"lib/deep/orphan.ts": "export function orphan(){}",
		},
		{ modules: { public: ["lib/deep/api.ts", "lib/deep/orphan.ts"] } },
	);
	expect(logs.match(/modules\/privateImport/g)).toHaveLength(1);
	expect(logs).toContain("spare は");
	expect(logs).toContain("lib/deep/orphan.ts  error  unused/files");
});

test("同じ所有者の補助処理だけを統合し、公開入口や別のグループを維持する", () => {
	const { logs } = project(
		{
			"main.ts": 'import "./features/a/start";',
			"features/a/start.ts":
				'import {local} from "./parts/local";import {open} from "./open";import {other} from "../b/parts/other";local();open();other();',
			"features/a/parts/local.ts": "export function local(){return 1}",
			"features/a/open.ts": "export function open(){return 2}",
			"features/b/parts/other.ts": "export function other(){return 3}",
		},
		{ modules },
	);
	const findings = logs
		.split("\n")
		.filter((line) => line.includes("modules/singleConsumer"));
	expect(findings).toHaveLength(1);
	expect(findings[0]).toContain("features/a/parts/local.ts");
});
