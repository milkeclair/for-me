import { expect, test } from "bun:test";
import { run } from "./project";

test("同じ関数の別名を複数の生成元に数えない", () => {
	const project = run({
		"main.ts": `interface Item {size:number}
function size(){return 1}
function make():Item {return {size:0}}
function all():Item[]{const build=make;const alias=build;return [make(),alias(),{size:size()}]}
all()`,
	});

	expect(project.coverage).toContainEqual(
		expect.objectContaining({ rule: "functions/mixedAggregation", checked: 1 }),
	);
	expect(project.diagnostics).not.toContainEqual(
		expect.objectContaining({ rule: "functions/mixedAggregation" }),
	);
});

const rule = "functions/mixedAggregation";
const sample = `interface Item {size:number}
function calc(){return 1}
function first():Item{return {size:1}}
function second():Item{return {size:2}}
function list():Item[]{return [first()]}
function other():Item[]{return [second()]}
function inspect(values:Item[]):Item[]{`;

test.each([
	["return [...values,...list(),...other()]", "valid"],
	["return [...values,...list(),{size:calc()}]", "unknown"],
	["return [...values,...list(),...other(),{size:calc()}]", "unknown"],
	[
		"return values.flatMap(x=>{if(x.size){console.log(x)}\nreturn [first(),second(),{size:calc()}]})",
		"unknown",
	],

	[
		"return [...values.flatMap(x=>{if(!x.size){return []}return list()}),...other(),{size:calc()}]",
		"violation",
	],
	[
		"const cache=new Map<string,Item[]>();const saved=cache.get('k');if(saved){return saved}const items=list();cache.set('k',items);return items",
		"valid",
	],
	[
		"const out:Item[]=[];switch(values.length){case 1:out.push(first());break;default:out.push(second());break}out.push({size:calc()});return out",
		"valid",
	],
	[
		"const out:Item[]=[];values.push(...out);return values.length?out:[first(),second(),{size:calc()}]",
		"violation",
	],

	["return [...values.flatMap(()=>list()),...list(),{size:calc()}]", "valid"],
	[
		"return [...values.flatMap(()=>list()),...values.flatMap(()=>other()),{size:calc()}]",
		"violation",
	],
	[
		"return [first(),second(), ...values.map(()=>({size:calc()}))]",
		"violation",
	],
	["return values.length?[first(),{size:calc()}]:[second()]", "valid"],
	[
		"const out:Item[]=[];for(const x of values){out.push(first(),second(),{size:calc()})}return out",
		"violation",
	],
	[
		"const out:Item[]=[];if(values.length){out.push(first())}else{out.push(second())}out.push({size:calc()});return out",
		"valid",
	],
	["const out:Item[]=[];values.push(...out);return out", "unknown"],
	[
		"return list().filter(x=>x.size).sort().concat(other(),{size:calc()})",
		"violation",
	],
	[
		"return values.reduce<Item[]>((acc,x)=>[...acc,first(),second(),{size:calc()}],[])",
		"violation",
	],
])("集約経路 %s", (body, status) => {
	const result = run({ "main.ts": `${sample}${body}}\ninspect([])` });
	const summary = result.coverage.find(
		(item: { rule: string }) => item.rule === rule,
	);

	expect(summary.outcomes).toContainEqual(
		expect.objectContaining({
			location: expect.stringMatching(/^main.ts:7:/),
			status,
		}),
	);
	expect(
		result.diagnostics.some(
			(issue: { rule: string; file: string }) =>
				issue.rule === rule && issue.file.startsWith("main.ts:7:"),
		),
	).toBe(status === "violation");
});

test("文字列配列を対象外として記録する", () => {
	const result = run({
		"main.ts": 'function labels(){ return ["red","blue"]; } labels()',
	});

	expect(result.coverage).toContainEqual(
		expect.objectContaining({ rule, checked: 0, excluded: 1, unknown: [] }),
	);
});
