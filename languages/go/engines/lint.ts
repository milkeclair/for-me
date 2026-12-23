import { execFileSync, spawnSync } from "node:child_process";

import { executable } from "../../../runtime/executable";

import { configure } from "./configure";

export function lint(
	cwd: string,
	options: { mode: "check" | "fix"; outputs: string[] },
) {
	return configure(options.outputs, (config) =>
		run(cwd, { mode: options.mode, config }),
	);
}

function run(
	cwd: string,
	{ mode, config }: { mode: "check" | "fix"; config: string },
) {
	const tool = executable("golangci-lint");
	const options = { cwd, env: { ...process.env, GOFLAGS: "-mod=readonly" } };
	const args = ["-c", config, "./..."];

	if (mode === "fix") {
		const result = spawnSync(tool, ["run", "--fix", ...args], options);

		if (result.status !== 0 && result.status !== 1) {
			throw result.error ?? Error(result.stderr.toString());
		}

		execFileSync(tool, ["fmt", ...args], options);

		return;
	}

	const result = spawnSync(tool, ["run", ...args], {
		...options,
		stdio: "inherit",
	});

	if (result.status === 1) {
		process.exitCode = 1;
	} else if (result.status !== 0) {
		throw result.error ?? Error("golangci-lint が異常終了しました。");
	}
}
