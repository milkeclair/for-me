import { afterAll, expect, test } from "bun:test";
import {
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "forme-check-"));
afterAll(() => rmSync(cwd, { recursive: true, force: true }));
symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "dir");
const plugin = resolve("typescript/rules/syntax/noDynamicImport.ts");
writeFileSync(
	join(cwd, "biome.json"),
	JSON.stringify({ plugins: [plugin], files: { includes: ["*.ts"] } }),
);

function run(...args: string[]) {
	return Bun.spawnSync(["node", resolve("dist/forme.js"), "check", ...args], {
		cwd,
	});
}

run("--write");
test("静的な指定でも動的importを検出し、プロジェクト設定で重大度を変えられる", () => {
	const source = join(cwd, "sample.ts");
	writeFileSync(source, 'import("./sample");\n');
	const result = run();
	expect(result.stderr.toString()).toContain("syntax/noDynamicImport");
	expect(result.exitCode).toBe(1);

	const rules = { syntax: { noDynamicImport: "info" } };
	writeFileSync(
		join(cwd, "forme.json"),
		JSON.stringify({ typescript: { rules } }),
	);
	const info = run();
	expect(info.stderr.toString()).toContain("info  syntax/noDynamicImport");
	expect(info.exitCode, info.stderr.toString()).toBe(0);
});

test("明示した場合だけ整形する", () => {
	const source = join(cwd, "sample.ts");
	writeFileSync(source, "export const example=1;");
	expect(run().exitCode).toBe(1);
	expect(readFileSync(source, "utf8")).toBe("export const example=1;");
	expect(run("--write").exitCode).toBe(0);
	expect(readFileSync(source, "utf8")).toBe("export const example = 1;\n");
});
