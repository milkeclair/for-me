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
