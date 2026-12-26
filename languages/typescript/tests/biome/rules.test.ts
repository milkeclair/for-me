import { expect, test } from "bun:test";
import { plugins } from "../../../../biome-manifest.json";
import { lint } from "./lint";

test("型と値の同居・座標・3語の名前・早期returnを許可する", () => {
	const { code, logs } = lint(`
 export interface Point {x:number;y:number}
 export const readUrlPath=({x,y}:Point)=>{
 if (x===y) {return x;}

 const offsets = [x, y] as const;

 return offsets;
 }
 `);

	expect(code, logs).toBe(0);
});

const statementOverflow = 21;

test.each([
	[
		"export function add(left:number,right:number){return left+right;}",
		"useConsistentFunctionStyle",
	],
	[
		"export const add=function(left:number,right:number){return left+right;}",
		"useArrowFunction",
	],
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
	["function load() {run();\nreturn true;}", "return の前"],
	["export {first} from './other';", "再 export"],
	["function save(ready:boolean){}", "真偽値には"],
	["const ready=false;", "真偽値には"],
	["function save(value:string){value='';}", "noParameterAssign"],
	["function run(){start();\nif(ok){go();}}", "分岐・ループ"],
	["function run(){while(ok){go();}\nend();}", "分岐・ループ"],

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
 export const run=(isReady:boolean,key:string)=>{
 const aa=0;const bb=0;const cc=0;const dd=0;const ee=0;

 const callback=()=>()=>key;

 if(isReady){go(aa,bb,cc,dd,ee,callback);}
 }

 const sequence=()=>{

 ${"go();".repeat(limit)}
 }

 sequence();
 `);

	expect(code, logs).toBe(0);
});

test("利用側で標準の整形と共有ルールが両方動く", () => {
	const { code, logs } = lint("export let total=1;", { command: "check" });

	expect(code).toBe(1);
	expect(logs).toContain("let を");
	expect(logs).toContain("format");
});

const violations = "let ready=false;const run=()=>()=>()=>()=>0;";

test("関数のルールだけをまとめて有効にする", () => {
	const { logs } = lint(violations, { rules: ["functions"] });

	expect(logs).toContain("関数のネスト");
	expect(logs).not.toContain("真偽値には");
});

test("カテゴリをまたいで選んだルールだけを有効にする", () => {
	const { logs } = lint(violations, {
		rules: ["functions/nesting", "naming/booleanPrefix"],
	});

	expect(logs).toContain("関数のネスト");
	expect(logs).toContain("真偽値には");
	expect(logs).not.toContain("let を");
});

test("デフォルトに登録済みの全ルールを含める", () => {
	const names = plugins.rules.flatMap((group) => Object.keys(group));

	expect(new Set(plugins.presets.recommended)).toEqual(new Set(names));
});

test("通常ファイルは4項目まで許可する", () => {
	const { code, logs } = lint(
		"export const read = (\n\tinput: { a: string; b: string; c: string; d: string },\n\tkey: string,\n) => {\n\treturn input.a + key;\n};\n",
		{ command: "check" },
	);

	expect(code, logs).toBe(0);
});

test("オーバーロードと動的なthisを必要とする関数式を許可する", () => {
	const { code, logs } = lint(`
 function read(value:string):string;
 function read(value:number):number;
 function read(value:string|number){return value;}
 export const current=function(this:{id:number}){return read(this.id);};
 `);

	expect(code, logs).toBe(0);
});

test("generatedという名前のディレクトリも既定では検査する", () => {
	const { logs } = lint("export const title = true;", {
		generated: "export let name = true;",
	});

	expect(logs).toContain("let を");
});
