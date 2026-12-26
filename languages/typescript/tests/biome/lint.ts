import { afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "forme-"));
const target = join(cwd, "node_modules/@milkeclair/forme");

afterAll(() => rmSync(cwd, { recursive: true, force: true }));

const run = (cmd: string[]) => {
	const result = Bun.spawnSync(cmd);

	if (result.exitCode !== 0) {
		throw Error(result.stderr.toString());
	}
};

mkdirSync(target, { recursive: true });
run(["bun", "pm", "pack", "--ignore-scripts", "--destination", cwd]);
const [archive] = new Bun.Glob("*.tgz").scanSync({ cwd, absolute: true });
run(["tar", "-xzf", archive, "-C", target, "--strip-components=1"]);

writeFileSync(
	join(cwd, "api.ts"),
	"/** @deprecated Use read instead. */\nexport function load() {}",
);

type Options = { command?: string; rules?: string[]; generated?: string };

export const lint = (
	source: string,
	{ command = "lint", rules, generated }: Options = {},
) => {
	const base = "@milkeclair/forme/biome";
	const configs = rules?.map((rule) => `${base}/${rule}`) ?? [base];
	writeFileSync(join(cwd, "biome.json"), JSON.stringify({ extends: configs }));

	const file = "sample.ts";
	const directory = join(cwd, "generated");

	if (generated) {
		mkdirSync(directory, { recursive: true });
		writeFileSync(join(directory, "output.ts"), generated);
	}

	writeFileSync(join(cwd, file), source);

	const result = Bun.spawnSync(
		[
			resolve("node_modules/.bin/biome"),
			command,
			"--max-diagnostics=none",
			file,
			...(generated ? ["generated"] : []),
		],
		{ cwd },
	);

	return {
		code: result.exitCode,
		logs: result.stderr.toString() + result.stdout.toString(),
	};
};
