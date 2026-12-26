import { expect, test } from "bun:test";
import { run } from "./project";

const scattered = "modules/scatteredUse";
const themes = {
	"main.ts": 'import "./button";import "./dialog";',
	"button.ts":
		'import {light} from "./themes/light/button";import {dark} from "./themes/dark/button";export const styles=[{color:light},{color:dark}]',
	"dialog.ts":
		'import {light} from "./themes/light/dialog";import {dark} from "./themes/dark/dialog";export const styles=[{color:light},{color:dark}]',
	"themes/light/button.ts": 'export const light="white"',
	"themes/dark/button.ts": 'export const dark="black"',
	"themes/light/dialog.ts": 'export const light="gray"',
	"themes/dark/dialog.ts": 'export const dark="navy"',
};
const separate = {
	directories: ["themes/light", "themes/dark"],
	why: "配色の単位で管理するため",
};

function matching(issues: { rule: string }[], rule: string) {
	return issues.filter((item) => item.rule === rule);
}

test("独立した2組の分散と意図的な分離を区別する", () => {
	const result = run(themes);
	expect(matching(result.diagnostics, scattered)).toEqual([
		expect.objectContaining({
			level: "error",
			evidence: expect.objectContaining({
				directories: ["themes/dark", "themes/light"],
			}),
		}),
	]);

	const accepted = run(themes, { separations: [separate] });
	expect(matching(accepted.diagnostics, scattered)).toEqual([]);
	expect(accepted.separations[0].why).toBe(separate.why);
	const shared = { ...themes, "dialog.ts": themes["button.ts"] };
	expect(matching(run(shared).diagnostics, scattered)).toEqual([]);
	const stale = run(shared, { separations: [separate] });
	expect(matching(stale.diagnostics, scattered)[0]).toMatchObject({
		file: "forme.json",
	});
});

test("空の理由、ワイルドカード、同じ組の逆順での重複は拒否する", () => {
	for (const list of [
		[{ ...separate, why: " " }],
		[{ ...separate, directories: ["themes/*", "themes/dark"] }],
		[
			separate,
			{ ...separate, directories: [...separate.directories].reverse() },
		],
	]) {
		expect(run(themes, { separations: list }).diagnostics[0].message).toContain(
			"separations",
		);
	}
});

test("同じ宣言から入口と補助処理を使うときだけ露出を指摘する", () => {
	const files = {
		"main.ts": 'import "./form";import "./batch";',
		"form.ts":
			'import {save} from "./storage/save";import {valid} from "./storage/valid";export function submit(v:string){return valid(v)&&save(v)}',
		"batch.ts": 'import {save} from "./storage/save";save("ok");',
		"storage/save.ts":
			'import {valid} from "./valid";export function save(v:string){return valid(v)&&v.length>1}',
		"storage/valid.ts": "export function valid(v:string){return !!v}",
	};
	const rule = "modules/exposedImplementation";
	expect(matching(run(files).diagnostics, rule)).toHaveLength(1);
	const fixed = {
		...files,
		"form.ts":
			'import {save} from "./storage/save";export function submit(v:string){return save(v)}',
	};
	expect(matching(run(fixed).diagnostics, rule)).toEqual([]);
	expect(matching(run(themes).diagnostics, rule)).toEqual([]);
});

test("共通の型・集約元を追跡し、配列が途中で変更された場合は未判定にする", () => {
	const code = `interface Item {value:number}

function calc(){return 1}

function first():Item[]{return []}

function second():Item[]{return []}

function items():Item[]{const output:Item[]=[];output.push({value:calc()});output.push(...first(),...second());return output}
items()`;
	const rule = "functions/mixedAggregation";
	expect(matching(run({ "main.ts": code }).diagnostics, rule)).toHaveLength(1);
	const changed = run({
		"main.ts": code.replace("return output", "output.length=0;return output"),
	});
	expect(matching(changed.diagnostics, rule)).toEqual([]);
	expect(matching(changed.coverage, scattered)).toEqual([
		expect.objectContaining({ unit: "resolvedSlot", total: 0 }),
	]);
	expect(matching(changed.coverage, rule)).toEqual([
		expect.objectContaining({
			unit: "return",
			unknown: [
				{
					location: expect.stringContaining("main.ts"),
					reason: expect.any(String),
				},
			],
		}),
	]);
});

test("幅は未使用の実装も数え、テストを含めず10件を許容する", () => {
	const files = Object.fromEntries(
		Array.from({ length: 10 }, (_unused, index) => [
			`src/file${index}.ts`,
			"export {};",
		]),
	);
	const sample = {
		"main.ts": "export {};",
		...files,
		"src/test.test.ts": "export {};",
	};
	const rule = "modules/directoryWidth";
	expect(matching(run(sample).diagnostics, rule)).toHaveLength(0);
	expect(
		matching(
			run({ ...sample, "src/extra.ts": "export {};" }).diagnostics,
			rule,
		),
	).toHaveLength(1);
});

test("接頭辞は単語単位で、連携する集合の最長一致だけを報告する", () => {
	const files = {
		"main.ts": "export {};",
		"parts/theme.ts": "export {};",
		"parts/userProfileLoad.ts": 'import "./user-profile-save";',
		"parts/user-profile-save.ts": 'import "./user_profile_delete";',
		"parts/user_profile_delete.ts": "export {};",
	};
	const rule = "modules/repeatedPrefix";
	expect(matching(run(files).diagnostics, rule)).toEqual([
		expect.objectContaining({
			evidence: expect.objectContaining({
				prefix: "user profile",
				links: expect.arrayContaining([
					["parts/userProfileLoad.ts", "parts/user-profile-save.ts"],
				]),
			}),
		}),
	]);
	expect(
		matching(
			run({ ...files, "parts/userProfileLoad.ts": "export {};" }).diagnostics,
			rule,
		),
	).toEqual([]);
});

test("共同利用する処理を除いても2組の専用実装がある場合に所有の混在を報告する", () => {
	const files = {
		"main.ts": 'import "./edit/size";import "./edit/move";',
		"edit/size.ts": 'import "./width";import "./height";import "./shared";',
		"edit/move.ts": 'import "./x";import "./y";import "./shared";',
		"edit/width.ts": "export {};",
		"edit/height.ts": "export {};",
		"edit/x.ts": "export {};",
		"edit/y.ts": "export {};",
		"edit/shared.ts": "export {};",
	};
	const rule = "modules/mixedOwnership";
	expect(matching(run(files).diagnostics, rule)).toEqual([
		expect.objectContaining({
			evidence: {
				owners: expect.arrayContaining([
					expect.objectContaining({
						entry: "edit/size.ts",
						exclusive: ["edit/height.ts", "edit/width.ts"],
						dependencies: [],
					}),
				]),
			},
		}),
	]);
	expect(
		matching(
			run({ ...files, "edit/x.ts": 'import "./height";' }).diagnostics,
			rule,
		),
	).toHaveLength(0);
});
