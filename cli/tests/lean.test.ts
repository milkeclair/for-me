import { expect, test } from "bun:test";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const timeout = 60_000;

function project() {
	const cwd = mkdtempSync(join(tmpdir(), "forme-lean-"));
	const run = (...args: string[]) =>
		Bun.spawnSync(["node", resolve("dist/forme.js"), ...args], { cwd });

	const write = (name: string, source: string) =>
		writeFileSync(join(cwd, name), source);

	copyFileSync("policies/lean-toolchain", join(cwd, "lean-toolchain"));
	write(
		"lakefile.toml",
		'name = "sample"\ndefaultTargets = ["Demo"]\n[[lean_lib]]\nname = "Demo"\n',
	);
	mkdirSync(join(cwd, "Demo"));
	write("Demo.lean", "def answer := 42\n");

	return { cwd, run, write };
}

test(
	"Lean 単独で導入し、未 import のモジュールとキャッシュ済みの sorry も検査する",
	() => {
		const { cwd, run, write } = project();

		try {
			expect(run("add", "lean").exitCode).toBe(0);
			const source = "theorem unfinished : True := by sorry\n";
			write("Demo/Proof.lean", source);

			for (const args of [[], ["lean/lake", "--write"]]) {
				const result = run("check", "--json", ...args);
				expect(result.exitCode).toBe(1);
				expect(JSON.parse(result.stdout.toString()).diagnostics).toEqual([
					expect.objectContaining({
						language: "lean",
						rule: "lean/sorry",
						file: "Demo/Proof.lean:1:8",
						level: "error",
						why: expect.stringContaining("証明"),
					}),
				]);
			}

			expect(readFileSync(join(cwd, "Demo/Proof.lean"), "utf8")).toBe(source);
			write("Demo/Proof.lean", "theorem finished : True := by trivial\n");
			const clean = run("check", "lean");
			expect(clean.exitCode, clean.stderr.toString()).toBe(0);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);

test(
	"通常は無効な名前空間の重複検査も有効にし、型エラーと区別する",
	() => {
		const { cwd, run, write } = project();

		try {
			expect(run("add", "lean/lake").exitCode).toBe(0);
			write(
				"Demo.lean",
				"namespace A\nnamespace A\ndef sample := 1\nend A\nend A\n",
			);
			const lint = run("check", "lean");
			expect(lint.exitCode).toBe(1);
			expect(lint.stderr.toString()).toContain("lean/lint");
			write("Demo/Import.lean", "import Demo\n");
			write("Demo.lean", "def sample : Nat := true\n");
			const build = run("check");
			expect(build.exitCode).toBe(1);
			expect(build.stderr.toString().match(/lean\/build/g)).toHaveLength(1);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);
