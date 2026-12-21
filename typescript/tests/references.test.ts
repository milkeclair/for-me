import { expect, test } from "bun:test";
import { project } from "./project";

test("名前空間と公開オブジェクトの利用メンバーを区別する", () => {
	const { logs } = project({
		"main.ts":
			'import * as api from "./api"; import actions from "./actions"; const {read:load}=api;load();const alias=actions; alias["run"]();',
		"api.ts": "export function read(){} export function write(){}",
		"actions.ts": "const list={run(){},stop(){}};export default list;",
		"tests/run.test.ts":
			'import actions from "../actions";actions.stop();import "./helper";',
		"tests/helper.ts": "export {};",
		"tests/orphan.ts": "export {};",
	});

	expect(logs).toContain("write は参照されていません");
	expect(logs).toContain("default.stop はテスト");
	expect(logs).toContain("tests/orphan.ts");
	expect(logs).not.toContain("helper.ts");
	expect(logs).not.toContain("default.run");
	expect(logs).not.toContain("read は");
});

test("動的キー・テスト入口・公開APIを保護する", () => {
	const { logs, code } = project(
		{
			"main.ts":
				'import actions from "./actions"; declare const key:string;actions[key]();',
			"actions.ts":
				"const actions:Record<string,()=>void>={run(){},stop(){}};export default actions;",
			"tests/setup.ts": "export {};",
			"library.ts": "export const answer=1;",
		},
		{ testEntries: ["tests/setup.ts"], publicEntries: ["library.ts"] },
	);
	expect(code, logs).toBe(0);
});

test("生成された型と実行入口の公開値を区別する", () => {
	const { logs } = project({
		"main.ts":
			'import * as api from "./generated/api";api.read();export const hidden=1;',
		"generated/api.ts":
			"export type Model=string;export function read(){} export function write(){}",
	});
	expect(logs).toContain("hidden は");
	expect(logs).toContain("write は");
	expect(logs).not.toContain("Model は");
});

test("ブラウザーテストの入口から CommonJS の補助ファイルをたどる", () => {
	const { code, logs } = project(
		{
			"main.ts": "export {};",
			"tsconfig.json": JSON.stringify({
				compilerOptions: {
					types: [],
					allowJs: true,
					noEmit: true,
					skipLibCheck: true,
				},
			}),
			"tests/browser.cjs": 'require("./support.cjs");',
			"tests/support.cjs": "module.exports = {};",
		},
		{ testEntries: ["tests/browser.cjs"] },
	);
	expect(code, logs).toBe(0);
});
