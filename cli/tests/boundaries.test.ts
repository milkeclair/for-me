import { afterEach, expect, test } from "bun:test";
import {
	mkdirSync,
	mkdtempSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const folders: string[] = [];
const rule = "modules/operationBoundary";
const why = "検査と保存で同じ変換を使うため";
const sources = {
	"main.ts": 'import {run} from "./editor/entry";run();',
	"editor/entry.ts":
		'import {render as view} from "../ui/button";export function run(){view()}',
	"ui/button.ts": "export const render = () => 1;",
	"editor/ui.test.ts": 'import { render } from "../ui/button";render();',
};

afterEach(() => {
	for (const folder of folders.splice(0)) {
		rmSync(folder, { recursive: true, force: true });
	}
});

function check(files: Record<string, string>, modules: object = {}) {
	const cwd = mkdtempSync(join(tmpdir(), "forme-level-"));
	folders.push(cwd);
	symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "dir");
	const project = {
		"forme.json": JSON.stringify({
			typescript: { entries: ["main.ts"], engines: ["compiler"], modules },
		}),
		"tsconfig.json": JSON.stringify({
			compilerOptions: { module: "preserve", types: [], skipLibCheck: true },
		}),
		...files,
	};

	for (const [name, content] of Object.entries(project)) {
		const path = join(cwd, name);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, content);
	}

	const result = Bun.spawnSync(
		["node", resolve("dist/forme.js"), "check", "--json", "--write"],
		{ cwd },
	);
	const { diagnostics, boundaries } = JSON.parse(result.stdout.toString());

	return { diagnostics, boundaries, code: result.exitCode };
}

test("未設定の兄弟間参照を宣言元と実際の利用位置で示し、why で補う", () => {
	const missing = check(sources);
	expect(missing.code).toBe(1);
	expect(missing.diagnostics).toContainEqual(
		expect.objectContaining({
			file: "ui",
			rule,
			level: "error",
			why: expect.stringContaining("公開契約"),
		}),
	);

	const result = check(sources, { boundaries: { ui: { why } } });
	expect(result.code, JSON.stringify(result.diagnostics)).toBe(0);
	expect(result.boundaries).toContainEqual(
		expect.objectContaining({
			directory: "ui",
			intent: { why },
			functions: [
				{
					name: "render",
					location: "ui/button.ts:1:14",
					users: [
						{
							location: expect.stringMatching(/^editor\/entry\.ts:1:/),
							basis: "declared",
						},
					],
				},
			],
		}),
	);
});

test("既存の公開宣言を使い、明示したAPIの範囲外への参照はエラーにする", () => {
	const modules = { public: ["ui/button.ts"] };
	const known = check(sources, modules);
	expect(known.code, JSON.stringify(known.diagnostics)).toBe(0);
	const restricted = check(sources, {
		...modules,
		boundaries: { ui: { why, api: [] } },
	});
	expect(restricted.code).toBe(1);
	expect(restricted.diagnostics[0].message).toContain("公開範囲外");
});

test("引数で選択される操作間の参照は許可し、内部処理の直呼びをwhyで上書きできない", () => {
	const handlers = {
		"main.ts": 'import {dispatch} from "./auth/router";dispatch("start");',
		"auth/router.ts":
			'import {start} from "./session/open";import {end} from "./account/stop";const actions={start,end};export function dispatch(key:keyof typeof actions){actions[key]()}',
		"auth/session/open.ts":
			'import {end} from "../account/stop";export function start(){end()}',
		"auth/account/stop.ts": "export function end(){}",
	};
	const valid = check(handlers);
	expect(valid.code, JSON.stringify(valid.diagnostics)).toBe(0);
	expect(JSON.stringify(valid.boundaries)).toContain("selected");

	// 共通親の外からの直接参照にも同じ公開範囲を適用する。
	const illegal = check(
		{
			...handlers,
			"main.ts": `${handlers["main.ts"]}import {raw} from "./auth/account/internal";raw();`,
			"auth/account/internal.ts": "export function raw(){}",
		},
		{
			groups: ["auth"],
			boundaries: { "auth/account": { why, api: ["end", "raw"] } },
		},
	);
	expect(illegal.code).toBe(1);
	expect(JSON.stringify(illegal.boundaries)).toContain("internalUse");
});

test("不要な説明、存在しないAPI、空の理由は設定の修正を求める", () => {
	const stale = check(sources, { groups: ["."], boundaries: { ui: { why } } });
	expect(stale.diagnostics[0].message).toContain("不要");
	const unknown = check(sources, {
		boundaries: { ui: { why, api: ["missing"] } },
	});
	expect(unknown.diagnostics[0].message).toContain("missing");
	const empty = check(sources, { boundaries: { ui: { why: " " } } });
	expect(empty.code).toBe(1);
	expect(empty.diagnostics[0].message).toContain("why");
});

function goFiles(folder: string) {
	return {
		[`${folder}/go.mod`]: "module example.com/sample\n\ngo 1.27.0\n",
		[`${folder}/main.go`]:
			'package main\nimport "example.com/sample/app"\nfunc main(){app.Run()}',
		[`${folder}/app/run.go`]:
			'package app\nimport "example.com/sample/tools"\nfunc Run(){tools.Render()}',
		[`${folder}/tools/render.go`]: "package tools\nfunc Render(){}",
	};
}

const projectTimeout = 60_000;

test(
	"GoとTypeScriptを一緒に検査し、プロジェクトごとに設計意図を分ける",
	() => {
		const config = {
			typescript: { entries: ["main.ts"], engines: ["compiler"] },
			go: {
				projects: ["server", "worker"],
				engines: ["analyzer"],
				modules: { boundaries: { "server/tools": { why } } },
			},
		};
		const { diagnostics, boundaries, code } = check({
			"forme.json": JSON.stringify(config),
			"main.ts": "const title:string = 1;",
			...goFiles("server"),
			...goFiles("worker"),
		});

		expect(code).toBe(1);
		expect(diagnostics).toContainEqual(
			expect.objectContaining({ language: "typescript" }),
		);
		expect(diagnostics).toContainEqual(
			expect.objectContaining({
				project: "worker",
				file: "worker/tools",
				rule,
			}),
		);
		expect(diagnostics).not.toContainEqual(
			expect.objectContaining({ project: "server", rule }),
		);
		expect(boundaries).toContainEqual(
			expect.objectContaining({
				project: "server",
				directory: "tools",
				intent: { why },
			}),
		);
	},
	projectTimeout,
);
