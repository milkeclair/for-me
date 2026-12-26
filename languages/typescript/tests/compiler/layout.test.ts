import { expect, test } from "bun:test";
import { project } from "./project";

const rule = "modules/directoryLevel";
const why = "独立して実行できる操作をまとめるため";
const components = {
	"ui/components/buttons/open.ts": "export function open(){}",
	"ui/components/icons/star.ts": "export function star(){}",
};
const ui =
	'import {open} from "./ui/components/buttons/open";import {star} from "./ui/components/icons/star";open();star();';

test("透過的な集約と並ぶ単独の宣言を指摘し、階層数の異なる集約同士は許可する", () => {
	const mixed = project({
		...components,
		"ui/Dialog.ts": "export function Dialog(){}",
		"ui/index.ts":
			'export {open} from "./components/buttons/open";export {star} from "./components/icons/star";',
		"main.ts":
			'import {open,star} from "./ui";open();star();import {Dialog} from "./ui/Dialog";Dialog();',
	});

	expect(mixed.logs).not.toContain("modules/privateImport");
	expect(mixed.logs).toContain(rule);
	expect(mixed.logs).toContain("ui/components: group");
	expect(mixed.logs).toContain("Dialog.ts#Dialog: unit");

	const aligned = project({
		...components,
		"ui/layouts/index.ts":
			'export {Dialog} from "./dialog/show";export {Panel} from "./panel/show";',
		"ui/layouts/dialog/show.ts": "export function Dialog(){}",
		"ui/layouts/panel/show.ts": "export function Panel(){}",
		"main.ts": `${ui}import {Dialog,Panel} from "./ui/layouts";Dialog();Panel();`,
	});

	expect(aligned.logs).not.toContain(rule);
});

test("内部への参照を加えても親の分類を変えず同じ参照は一度だけ報告する", () => {
	const files = {
		...components,
		"ui/dialog/header/show.ts": "export function show(){}",
		"ui/dialog/open.ts":
			'import {show} from "./header/show";export function render(){show()}',
		"main.ts":
			ui +
			'import {render} from "./ui/dialog/open";render();import {show} from "./ui/dialog/header/show";show();',
	};

	const result = project(files);

	expect(result.logs).toContain("ui/dialog: unit");
	expect(result.logs).toContain("modules/privateImport");
	expect(result.logs).not.toContain("modules/operationBoundary");
});

const dispatch = {
	"main.ts":
		'import {dispatch} from "./commands/run";import {read} from "./client/read";dispatch("a");read();',
	"client/read.ts": "export function read(){}",
	"commands/run.ts":
		'import {a} from "./one/a";import {b} from "./two/b";export function dispatch(key:"a"|"b"){switch(key){case "a":return a();case "b":return b()}}',
	"commands/one/a.ts": "export function a(){}",
	"commands/two/b.ts": "export function b(){}",
};

const inspect = (commands: object) => {
	return project(dispatch, {
		modules: { boundaries: { commands: { why, ...commands } } },
	});
};

test("選択処理だけでは分類せず、設定後も兄弟との比較は続ける", () => {
	expect(inspect({}).logs).toContain("kind と why");
	expect(inspect({ kind: "group" }).logs).toContain("兄弟の抽象度");

	const result = inspect({ kind: "unit" });

	expect(result.logs).not.toContain(rule);
	expect(inspect({ kind: "unit", entry: ["dispatch"] }).logs).toContain(
		"entry は不要",
	);
});

test("同じファイル内の独立した操作と入口を宣言単位で区別する", () => {
	const files = {
		...dispatch,
		"commands/run.ts": `${dispatch["commands/run.ts"]}\n\nexport function version(){return 1}`,
		"main.ts": `${dispatch["main.ts"]}import {version} from "./commands/run";version();`,
	};
	const settings = { why, kind: "unit", entry: ["dispatch"] };
	const run = (commands: object) =>
		project(files, { modules: { boundaries: { commands } } });

	expect(run({ why }).logs).toContain("entry と why");

	const valid = run(settings);

	expect(valid.logs).not.toContain(rule);
	expect(run({ ...settings, entry: ["version"] }).logs).toContain(
		"子の機能を利用していません",
	);
	expect(run({ ...settings, api: ["version"] }).logs).toContain(
		"api の公開範囲外",
	);
});

test("子の結果を別の子に渡す場合は一つの機能として扱い、不要な指定を報告する", () => {
	const files = {
		...dispatch,
		"commands/run.ts":
			'import {a} from "./one/a";import {b} from "./two/b";export function dispatch(key:string){return b(a(key))}',
		"commands/one/a.ts": "export function a(key:string){return key.trim()}",
		"commands/two/b.ts": "export function b(key:string){return key.length}",
	};

	const result = project(files);

	expect(result.logs).not.toContain(rule);

	const stale = project(files, {
		modules: { boundaries: { commands: { why, kind: "unit" } } },
	});

	expect(stale.logs).toContain("kind は不要");
});

test("公開入口が未使用でも内部への直接参照を許可しない", () => {
	const result = project({
		"main.ts": 'import {open} from "./dialog/internal/open";open();',
		"dialog/index.ts": 'export {open} from "./internal/open";',
		"dialog/internal/open.ts": "export function open(){}",
	});

	expect(result.logs).toContain("modules/privateImport");
});

test("子だけが未確定なら親の判定を連鎖させない", () => {
	const result = project({
		...components,
		"main.ts": `${ui}import {show} from "./ui/layouts/dialog/show";show();import {read} from "./client/read";read();`,
		"ui/layouts/dialog/show.ts": "export function show(){}",
		"client/read.ts": "export function read(){}",
	});

	expect(result.logs).toContain("ui/layouts の役割");
	expect(result.logs.match(/modules\/directoryLevel/g)).toHaveLength(1);
});

test("一時変数を通る合成と、戻り値が別々の処理を区別する", () => {
	const files = {
		...dispatch,
		"commands/one/a.ts": "export function a(){return 'a'}",
		"commands/two/b.ts": "export function b(key:string){return key.length}",
	};
	const run = (body: string) =>
		project({
			...files,
			"commands/run.ts": `import {a} from "./one/a";import {b} from "./two/b";export function dispatch(key:string){${body}}`,
		});

	expect(run("const name=a();return b(name)").logs).not.toContain(rule);
	expect(run("if(key){return a()}return b(key)").logs).toContain(
		"共通の結果を確認できない",
	);
});

test("同名の入口はファイル名で指定し、単独名では拒否する", () => {
	const files = {
		...dispatch,
		"commands/extra.ts": "export function dispatch(){}",
		"main.ts": `${dispatch["main.ts"]}import {dispatch as other} from "./commands/extra";other();`,
	};
	const run = (name: string) =>
		project(files, {
			modules: {
				boundaries: { commands: { why, kind: "unit", entry: [name] } },
			},
		});

	expect(run("dispatch").logs).toContain("一意に解決できません");
	expect(run("run.ts#dispatch").logs).not.toContain(rule);
});
