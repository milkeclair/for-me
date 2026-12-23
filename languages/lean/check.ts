import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { paths } from "../../tooling/config/paths";
import { sectionFor } from "../../tooling/config/section";
import type { Finding, Reporter } from "../../tooling/diagnostics/report";
import { findings } from "./findings";

function packageRoot(path: string) {
	return ["lakefile.toml", "lakefile.lean"].some((file) =>
		existsSync(join(path, file)),
	);
}

// Lake の既定の検査対象には、実行ファイルから import されないモジュールが含まれない。
function modules(path: string, parents: string[] = []): string[] {
	return readdirSync(path, { withFileTypes: true }).flatMap((item) => {
		const name = item.name;

		if (
			name.startsWith(".") ||
			name === "node_modules" ||
			name === "lakefile.lean"
		) {
			return [];
		}

		if (item.isDirectory()) {
			const child = join(path, name);

			return packageRoot(child) ? [] : modules(child, [...parents, name]);
		}

		return item.isFile() && name.endsWith(".lean")
			? [[...parents, name.replace(/\.lean$/, "")].join(".")]
			: [];
	});
}

const maxBuffer = 16_777_216;

function lint(project: string) {
	if (!packageRoot(project)) {
		throw Error(
			`${project} に lakefile.toml または lakefile.lean がありません。`,
		);
	}

	const names = modules(project);

	if (names.some((name) => name.startsWith("-"))) {
		throw Error("ハイフンで始まる Lean モジュール名は使用できません。");
	}

	if (!names.length) {
		throw Error(`${project} に検査対象の Lean モジュールがありません。`);
	}

	// Lake は各モジュールの環境を読み込むため、プロセスを分けて使用メモリを抑える。
	const issues = new Map<string, Finding>();

	for (const name of names) {
		for (const issue of inspect(project, name)) {
			issues.set(JSON.stringify(issue), issue);
		}
	}

	return [...issues.values()];
}

function inspect(project: string, name: string) {
	const args = [
		"--wfail",
		"lint",
		"--builtin-only",
		"--linters=.all,-.missingDocs",
		name,
	];
	const result = spawnSync("lake", args, {
		cwd: project,
		encoding: "utf8",
		maxBuffer,
	});

	if (result.error) {
		throw result.error;
	}

	if (result.status === 0) {
		return [];
	}

	return findings(project, `${result.stderr}\n${result.stdout}`);
}

export function checkLean(output: Reporter) {
	const { config, section } = sectionFor("lean");

	if (config.lean === undefined) {
		throw Error("forme add lean で導入してください。");
	}

	const projects = paths(section.projects ?? ["."]);

	if (!projects.length) {
		throw Error("lean.projects に Lake プロジェクトを指定してください。");
	}

	for (const project of new Set(projects)) {
		output.report({ language: "lean", project }, lint(project));
	}
}
