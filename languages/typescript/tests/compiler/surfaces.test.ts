import { expect, test } from "bun:test";
import { project } from "./project";

test("公開オブジェクトの別名と独立した関数利用をたどる", () => {
	const { logs } = project({
		"main.ts": 'import api from "./api";import "./feature"; api.first();',
		"feature.ts": 'import actions from "./api";actions.second();',
		"api.ts": "const pair={first(){},second(){}};export default pair;",
	});

	expect(logs).toContain("exports/groupedFunctions");
});

test("外部で明示された関数をまとめた契約を許可する", () => {
	const { code, logs } = project({
		"main.ts": 'import api from "./api";import "./feature";api.first();',
		"feature.ts": 'import actions from "./api";actions.second();',
		"external.d.ts":
			'declare module "plugin" {export interface Plugin {first():void;second():void}}',
		"api.ts":
			'import type {Plugin} from "plugin";export default {first(){},second(){}} satisfies Plugin;',
	});

	expect(code, logs).toBe(0);
});

test("単一利用先の小さい関数と単純な内部委譲を検出する", () => {
	const { logs } = project({
		"main.ts":
			'import {double} from "./double"; function run(id:number){return id;}function execute(id:number){return run(id);}execute(double(2));',
		"double.ts": "export function double(value:number){return value*2;}",
	});

	expect(logs).toContain("functions/redundantWrapper");
	expect(logs).toContain("modules/singleConsumer");
});

test("引数の変更・イベント・コールバックを単純委譲にしない", () => {
	const { code, logs } = project({
		"main.ts":
			"function run(id:number){return id;}\n\nconst load=()=>run(1);load();[1].map(id=>run(id));",
	});

	expect(code, logs).toBe(0);
});

test("転送が2階層続くときだけ指摘する", () => {
	const { logs } = project({
		"main.ts": `
 type Input={id:string;value:number;title:string};
 function root(input:Input){return middle(input);}
 function middle(arg:Input){return leaf(arg);}
 function leaf(source:Input){return source.id;}
 `,
	});

	expect(logs.match(/functions\/passThrough/g)).toHaveLength(1);
});

test("JSXのProps名を変えても転送経路をたどる", () => {
	const { logs } = project({
		"main.ts": 'import "./View";',
		"View.tsx": `
 type Model={id:string;url:string;active:boolean};
 function Panel({item}:{item:Model}){return <List model={item}/>;}
 function List({model}:{model:Model}){return <View current={model}/>;}
 function View({current}:{current:Model}){return null;}
 `,
	});

	expect(logs).toContain("functions/passThrough");
});

test("アロー関数でも専用ヘルパー、単純な委譲、Hook の別名を識別する", () => {
	const { logs } = project({
		"main.ts":
			'import {double} from "./double";import theme from "./theme";const run=(id:number)=>id;const execute=(id:number)=>run(id);execute(double(theme()));',
		"double.ts": "export const double=(value:number)=>value*2;",
		"theme.ts": "const useTheme=()=>1;export default useTheme;",
	});

	expect(logs).toContain("functions/redundantWrapper");
	expect(logs).toContain("modules/singleConsumer");
	expect(logs).toContain("naming/hookAlias");
});

test("再帰するアロー関数を自身への単純な委譲としない", () => {
	const { logs, code } = project({
		"main.ts":
			"const descend:(value:number)=>number=(id:number)=>descend(id); descend(1);",
	});

	expect(code, logs).toBe(0);
});
