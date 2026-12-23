import { execFileSync, spawnSync } from "node:child_process";
import { relative } from "node:path";
import { record } from "../../../config/record";
import { executable } from "../../../runtime/executable";
import { configure } from "./configure";
import { invoke } from "./invoke";

const maxBuffer = 134_217_728;

function diagnostic(issue: unknown) {
	if (!record(issue) || !record(issue.Pos)) {
		throw Error("golangci-lint の診断位置を取得できません。");
	}

	const { FromLinter: rule, Text: message } = issue;
	const { Filename: file, Line: line, Column: column } = issue.Pos;

	if (
		typeof rule !== "string" ||
		typeof message !== "string" ||
		typeof file !== "string" ||
		typeof line !== "number" ||
		typeof column !== "number"
	) {
		throw Error("golangci-lint の診断形式が不正です。");
	}

	return { rule, message, file, line, column };
}

type Issue = ReturnType<typeof diagnostic>;

function position(issue: Issue) {
	return `${issue.file}:${issue.line}:${issue.column}`;
}

function verified(cwd: string, issues: Issue[]) {
	const input = issues
		.filter((issue) => issue.rule === "bodyclose")
		.map(position);

	if (!input.length) {
		return new Set<string>();
	}

	try {
		const output = invoke(cwd, { input, args: ["--verify-bodies"] });

		return new Set<string>(JSON.parse(output));
	} catch {
		// 解放を確認できない場合は元の診断を残す。
		return new Set<string>();
	}
}

function report(issues: Issue[], cwd: string) {
	const closed = verified(cwd, issues);

	for (const issue of issues) {
		if (issue.rule === "bodyclose" && closed.has(position(issue))) {
			continue;
		}

		const { file, line, column } = issue;
		console.error(
			`${relative(process.cwd(), file)}:${line}:${column}: ${issue.message} (${issue.rule})`,
		);
		process.exitCode = 1;
	}
}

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
	// 同じビルドタグで解析し、モジュールの書き換えだけは常に禁止する。
	const flags = [process.env.GOFLAGS, "-mod=readonly"]
		.filter(Boolean)
		.join(" ");
	const options = {
		cwd,
		maxBuffer,
		env: { ...process.env, GOFLAGS: flags },
	};
	const args = ["-c", config, "./..."];

	if (mode === "fix") {
		const result = spawnSync(tool, ["run", "--fix", ...args], options);

		if (result.status !== 0 && result.status !== 1) {
			throw result.error ?? Error(result.stderr.toString());
		}

		execFileSync(tool, ["fmt", ...args], options);

		return;
	}

	const output = [
		"--output.json.path=stdout",
		"--path-mode=abs",
		"--show-stats=false",
	];
	const result = spawnSync(tool, ["run", ...output, ...args], {
		...options,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "inherit"],
	});

	if (result.status === 0) {
		return;
	}

	if (result.status !== 1) {
		throw result.error ?? Error("golangci-lint が異常終了しました。");
	}

	const issues: unknown = JSON.parse(result.stdout).Issues;

	if (!Array.isArray(issues) || !issues.length) {
		throw Error("golangci-lint の診断を取得できません。");
	}

	report(issues.map(diagnostic), cwd);
}
