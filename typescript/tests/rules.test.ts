import { expect, test } from "bun:test";
import { plugins } from "../../biome-manifest.json";
import { lint } from "./lint";

test("型と値の同居・座標・3語の名前・早期returnを許可する", () => {
	const { code, logs } = lint(`
 export interface Point {x:number;y:number}
 export function readUrlPath({x,y}:Point) {
 if (x===y) {return x;}

 const offsets = [x, y] as const;

 return offsets;
 }
 `);
	expect(code, logs).toBe(0);
});

const statementOverflow = 21;

test.each([
	["const unused = 1;", "noUnusedVariables"],
	[
		"export function run(input:string){return 1;}",
		"noUnusedFunctionParameters",
	],
	['import { read } from "./other";', "noUnusedImports"],
	['import { load } from "./api"; load();', "noDeprecatedImports"],
	["export function run(){ return 1;\n\nrun(); }", "noUnreachable"],
	["export const first=1, second=2;", "値の export"],
	["export {first,second} from './other';", "値の export"],
	["export * as other from './other';", "公開する値"],
	["export * from './other';", "公開する値"],
	["function first() {}\nfunction second() {}", "関数の間"],
	["function load() {run();\nreturn true;}", "return の前"],
	["export {first} from './other';", "再 export"],
	["function save(ready:boolean){}", "真偽値には"],
	["const ready=false;", "真偽値には"],
	["function save(value:string){value='';}", "noParameterAssign"],
	["invoke(key,false);", "真偽値の位置引数"],
	["function run(){start();\nif(ok){go();}}", "分岐・ループ"],
	["function run(){while(ok){go();}\nend();}", "分岐・ループ"],
	[
		"const aa=0;const bb=0;const cc=0;const dd=0;const ee=0;const ff=0;",
		"連続する宣言",
	],
	["type Result=ReturnType<ReturnType<typeof run>>;", "ユーティリティ型"],
	[
		"function move(box:{x:number;y:number;size:number;width:number;height:number}){}",
		"インライン型",
	],
	["const run=()=>()=>()=>()=>0;", "関数のネスト"],
	[
		`function run(){${"go();".repeat(statementOverflow)}}`,
		"noExcessiveStatementsPerFunction",
	],
	["setInterval(run,delay);", "待ち時間"],
	["window.setTimeout(run,options.delay);", "待ち時間"],
	["setTimeout(run,123);", "noMagicNumbers"],
	["const n=1;", "具体的な名前"],
	["const state={};", "具体的な名前"],
	["function getActiveTabUrl(){}", "3単語"],
	["type ActiveURLParserOptions = string;", "3単語"],
	["const READ_APP_THEME_KEY=1;", "3単語"],
	["function load(one,two,three){}", "3引数"],
	["const page=input as Page;", "型アサーション"],
	["const page=<Page>input;", "型アサーション"],
	["for(let index=0;index<3;index++){}", "let を"],
	['void import("./fixed");', "動的 import"],
	["void import(name);", "動的 import"],
	["class Panel {}", "クラスを"],
])("%s をエラーにする", (source, message) => {
	const { code, logs } = lint(source);
	expect(code, logs).toBe(1);
	expect(logs).toContain(message);
});

test("名前付きの型、異種の型の組み合わせ、既定のパネルの共有を許可する", () => {
	const { code, logs } = lint(`
 export type Position={x:number;y:number;size:number;width:number;height:number};
 export type Snapshot=Awaited<ReturnType<typeof load>>;
 export { default } from "./Settings";
 `);
	expect(code, logs).toBe(0);
});

test("文数・宣言・ネストの上限ちょうどを許可する", () => {
	const limit = 20;
	const { code, logs } = lint(`
 export function run(isReady:boolean, key:string){
 const aa=0;const bb=0;const cc=0;const dd=0;const ee=0;

 const callback=()=>()=>key;

 if(isReady){go(aa,bb,cc,dd,ee,callback);}
 }

 function sequence(){

 ${"go();".repeat(limit)}
 }

 sequence();
 `);
	expect(code, logs).toBe(0);
});

test("利用側で標準の整形と共有ルールが両方動く", () => {
	const { code, logs } = lint("export const getActiveTabUrl=1;", {
		command: "check",
	});
	expect(code).toBe(1);
	expect(logs).toContain("3単語");
	expect(logs).toContain("format");
});

const violations =
	"function getActiveTabUrl(one,two,three){invoke(one,false);}";

test("関数のルールだけをまとめて有効にする", () => {
	const { logs } = lint(violations, { rules: ["functions"] });
	expect(logs).toContain("3引数");
	expect(logs).toContain("真偽値の位置引数");
	expect(logs).not.toContain("3単語");
});

test("カテゴリをまたいで選んだルールだけを有効にする", () => {
	const { logs } = lint(violations, {
		rules: ["functions/parameterObject", "naming/wordCount"],
	});
	expect(logs).toContain("3引数");
	expect(logs).toContain("3単語");
	expect(logs).not.toContain("真偽値の位置引数");
});

test("デフォルトに登録済みの全ルールを含める", () => {
	const names = plugins.rules.flatMap((group) => Object.keys(group));

	expect(new Set(plugins.presets.recommended)).toEqual(new Set(names));
});

test("生成ディレクトリの整形・命名を除外し通常ファイルは4項目まで許可する", () => {
	const { code, logs } = lint(
		"export function read(\n\tthis: unknown,\n\tinput: { a: string; b: string; c: string; d: string },\n\tkey: string,\n) {\n\treturn input.a + key;\n}\n",
		{ command: "check", generated: "export let getActiveTabUrl=  123;" },
	);
	expect(code, logs).toBe(0);
});
