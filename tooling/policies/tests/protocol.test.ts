import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { executable } from "../../runtime/executable";

test.each([
	["未定義の種類", { kind: "unknown" }],
	["行数の欠落", { kind: "file" }],
	["宣言数の型違い", { kind: "spacing", declarations: "0", adjacent: false }],
	[
		"不正な型の用途",
		{ kind: "shape", role: "unknown", properties: 1, unused: 0 },
	],
])("%sがあれば一部だけの診断を返さず失敗する", (_label, invalid) => {
	const input = [
		{
			kind: "identifier",
			name: "state",
			single: true,
			id: 0,
			sourceGenerated: false,
		},
		{ ...invalid, id: 1, sourceGenerated: false },
	];

	const result = spawnSync(executable("policies"), [], {
		input: JSON.stringify(input),
		encoding: "utf8",
	});

	expect(result.status).toBe(1);
	expect(result.stderr).toContain("fact 1");
	expect(result.stdout).toBe("");
});
