import { afterEach, expect, test } from "bun:test";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const roots: string[] = [];
const preset = "@milkeclair/forme/biome";

afterEach(() => {
	for (const root of roots.splice(0)) {
		rmSync(root, { recursive: true, force: true });
	}
});

function project() {
	const cwd = mkdtempSync(join(tmpdir(), "forme-test-"));
	roots.push(cwd);

	function run(...args: string[]) {
		return Bun.spawnSync(["node", resolve("dist/forme.js"), ...args], {
			cwd,
			env: { ...process.env, npm_config_offline: "true" },
		});
	}

	return { run, file: (path: string) => join(cwd, path) };
}

function configured() {
	const repo = project();
	const devDependencies = {
		"@biomejs/biome": "2.6.11",
		"@milkeclair/forme": "0.1.0",
	};
	writeFileSync(repo.file("package.json"), JSON.stringify({ devDependencies }));

	return repo;
}

test("GitHubをまとめて導入し、変更済みファイルは明示した場合だけ置き換える", () => {
	const { run, file } = project();
	const template = file(".github/pull_request_template.md");
	expect(run("add", "github").exitCode).toBe(0);
	expect(existsSync(file(".github/ISSUE_TEMPLATE/bug.yml"))).toBe(true);
	expect(existsSync(file(".github/ISSUE_TEMPLATE/proposal.yml"))).toBe(true);

	const original = readFileSync(template, "utf8");
	writeFileSync(template, "edited");

	expect(run("add", "github/pr").exitCode).toBe(0);
	expect(readFileSync(template, "utf8")).toBe("edited");

	expect(run("update", "github/pr", "--force").exitCode).toBe(0);
	expect(readFileSync(template, "utf8")).toBe(original);
});

test("対象の誤記があれば書き込み前に停止する", () => {
	const { run, file } = project();
	expect(run("add", "github", "unknown").exitCode).toBe(1);
	expect(existsSync(file(".github"))).toBe(false);
});

test("リンク先のテンプレートは上書きしない", () => {
	const { run, file } = project();
	symlinkSync(file("."), file(".github"));
	expect(run("add", "github", "--force").exitCode).toBe(1);
	expect(existsSync(file("pull_request_template.md"))).toBe(false);
});

test("既存設定を保持し、再実行しても extends は重複しない", () => {
	const { run, file } = configured();
	const target = file("biome.json");
	const formatter = { enabled: false };
	writeFileSync(
		target,
		JSON.stringify({ formatter, extends: ["./base.json"] }),
	);

	expect(run("add", "biome").exitCode).toBe(0);
	expect(run("add", "biome").exitCode).toBe(0);
	expect(JSON.parse(readFileSync(target, "utf8"))).toEqual({
		formatter,
		extends: ["./base.json", preset],
	});
});

test("コメント付き設定は保持して手順を表示する", () => {
	const { run, file } = configured();
	const source = "{\n // keep\n}";
	writeFileSync(file("biome.jsonc"), source);

	const result = run("add", "biome");
	expect(result.exitCode).toBe(0);
	expect(result.stderr.toString()).toContain(preset);
	expect(readFileSync(file("biome.jsonc"), "utf8")).toBe(source);
	expect(existsSync(file("biome.json"))).toBe(false);
});
