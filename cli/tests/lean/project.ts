import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export const project = () => {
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
};
