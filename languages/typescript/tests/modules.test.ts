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
