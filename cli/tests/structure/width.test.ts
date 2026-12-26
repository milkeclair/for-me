import { expect, test } from "bun:test";
import { run } from "./project";

const matching = (issues: { rule: string }[], rule: string) => {
	return issues.filter((item) => item.rule === rule);
};

test("幅はテストを含めて直下10件を許容する", () => {
	const files = Object.fromEntries(
		Array.from({ length: 10 }, (_unused, index) => [
			`src/file${index}.ts`,
			"export {};",
		]),
	);
	const sample = {
		"main.ts": "export {};",
		...files,
	};
	const rule = "modules/directoryWidth";

	expect(matching(run(sample).diagnostics, rule)).toHaveLength(0);
	expect(
		matching(
			run({ ...sample, "src/extra.test.ts": "export {};" }).diagnostics,
			rule,
		),
	).toHaveLength(1);
});
