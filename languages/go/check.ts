import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { report } from "../../config/report";
import { fixSpacing } from "../../policies/fixSpacing";
import { type Engine, load } from "./config/load";
import { analyze } from "./engines/analyze";
import { lint } from "./engines/lint";

const passes = 3;

function tidy(cwd: string) {
	const result = spawnSync("go", ["mod", "tidy", "-diff"], {
		cwd,
		encoding: "utf8",
	});

	if (result.error || (result.status !== 0 && !result.stdout)) {
		throw result.error ?? Error(result.stderr);
	}

	return result.status
		? [{ file: "go.mod", rule: "dependencies/tidy", message: result.stdout }]
		: [];
}

function inspect(
	project: string,
	options: { settings: ReturnType<typeof load>; write: boolean },
) {
	const { settings, write } = options;

	function pass(remaining: number): ReturnType<typeof analyze> {
		const findings = analyze(project, settings);

		if (remaining && fixSpacing(findings, project)) {
			return pass(remaining - 1);
		}

		return findings;
	}

	const issues = pass(write ? passes : 0);

	if (settings.levels.get("dependencies/tidy") !== "off") {
		issues.push(...tidy(project));
	}

	report(
		settings,
		issues.map((issue) => ({ ...issue, file: join(project, issue.file) })),
	);
}

export function checkGo(options: { write: boolean; engines: Engine[] }) {
	const settings = load();
	const selected = options.engines.length ? options.engines : settings.engines;

	for (const engine of selected) {
		if (!settings.current.config.go || !settings.engines.includes(engine)) {
			throw Error(`forme add go/${engine} で導入してください。`);
		}
	}

	for (const project of settings.projects) {
		if (!existsSync(join(project, "go.mod"))) {
			throw Error(`${project} に go.mod がありません。`);
		}

		if (selected.includes("golangci-lint")) {
			lint(project, options.write);
		}

		if (selected.includes("analyzer")) {
			inspect(project, { settings, write: options.write });
		}
	}
}
