import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { project } from "./project";

test("順序に依存しない重複と引数で受け渡す包含型を区別する", () => {
	const { logs } = project({
		"main.ts": `
 type Start={url:string;owner:number;active:boolean};
 interface Same {active:boolean; owner:number;url:string}
 type Extended={url:string;owner:number;active:boolean;id:string};
 function begin(input:Start){return input.url;}
 function end(input:Extended){return begin(input);}
 `,
	});
	expect(logs).toContain("types/duplicateShape");
	expect(logs).toContain("types/overlappingShape");
});

test("型の合成・引数・推論した戻り値の上限を検査する", () => {
	const { logs } = project({
		"main.ts": `
 type First={a:string;b:string;c:string;d:string};
 type Second={e:string;f:string;g:string;h:string};
 type Both=First&Second;
 function take(input:Both){return input.a;}
 function make(){return {a:1,b:2,c:3,d:4,e:5,f:6};}
 `,
	});
	expect(logs).toContain("型のプロパティが 8");
	expect(logs).toContain("引数のプロパティが 8");
	expect(logs).toContain("戻り値のプロパティが 6");
	expect(logs).toContain("functions/excessiveInput");
});

test("分割代入したオブジェクトも必要な項目に絞る", () => {
	const { logs } = project({
		"main.ts": `
 type Item={a:string;b:string;c:string;d:string};
 function take({item}:{item:Item}){return item.a;}
 `,
	});
	expect(logs).toContain("functions/excessiveInput");
});

test("修飾子の違い・データの受け渡しがない包含・上限ちょうどを許可する", () => {
	const { code, logs } = project({
		"main.ts": `
 type Item={a:string;b:string;c:string};
 type Other={a:string;b:string;readonly c:string};
 type Maybe={a:string;b:string;c?:string};
 type Five={a:string;b:string;c:string;d:string;e:string};
 function take(item:Five){return [item.a,item.b,item.c];}
 `,
	});
	expect(code, logs).toBe(0);
});

test("ジェネリック型の単純な型引数の改名を区別しない", () => {
	const { logs } = project({
		"main.ts":
			"type First<Item>={id:number;name:string;value:Item};type Second<Value>={name:string;value:Value;id:number};",
	});
	expect(logs).toContain("types/duplicateShape");
});

test("外部 API のコールバックと自作関数の位置引数を区別する", () => {
	const { logs } = project(
		{
			"biome.json": JSON.stringify({
				plugins: [resolve("typescript/rules/functions/parameterObject.ts")],
			}),
			"main.ts":
				"export const list=[1].map((item,index,items)=>item+items[index]); function custom(one:number,two:number,three:number){return one+two+three;}custom(1,2,3);",
		},
		{ engines: ["biome", "compiler"], publicEntries: ["main.ts"] },
	);
	expect(logs.match(/functions\/parameterObject/g)).toHaveLength(1);
});
