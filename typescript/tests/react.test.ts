import { expect, test } from "bun:test";
import { project } from "./project";

const declarations = `
declare namespace JSX {interface IntrinsicElements {div:unknown}}
declare module "react" {
 export function createContext(value:number):unknown;
 export function useExample():number;
 export function memo<T>(fn:T):T;
}`;

test("Props の利用先・Hook の別名・自作 Context を検査する", () => {
	const { logs } = project({
		"main.ts": 'import "./View";',
		"jsx.d.ts": declarations,
		"View.tsx": `
 import {memo,createContext as make,useExample as Load} from "react";
 import * as React from "react";
 type Input={id:string;onClick:()=>void};
 const View=memo(({id}:Input)=><div>{id}</div>);
 const Store=make(1);
 const Other=React.createContext(2);
 `,
	});
	expect(logs).toContain("react/inlineProps");
	expect(logs).toContain("naming/hookAlias");
	expect(logs.match(/react\/noContext/g)).toHaveLength(2);
});

test("共有Props、型だけの別名、ローカルの同名関数を許可する", () => {
	const { logs, code } = project({
		"main.ts": 'import "./View";',
		"jsx.d.ts": declarations,
		"View.tsx": `
 import type {useExample as Example} from "react";
 type Input={id:string};
 function View({id}:Input){return <div>{id}</div>}
 function Label({id}:Input){return <div>{id}</div>}
 function createContext(){return 1}
 createContext();
 `,
	});
	expect(code, logs).toBe(0);
});
