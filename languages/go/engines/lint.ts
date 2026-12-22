import { execFileSync, spawnSync } from "node:child_process";
import { basename, resolve } from "node:path";
import { executable } from "../../../runtime/executable";

const root =
	basename(import.meta.dirname) === "dist"
		? resolve(import.meta.dirname, "../languages/go/engines")
		: import.meta.dirname;
const config = resolve(root, "golangci/config.yml");

export function lint(cwd: string, mode: "check" | "fix") {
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
