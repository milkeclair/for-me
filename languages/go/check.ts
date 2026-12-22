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
	options: {
		settings: ReturnType<typeof load>;
		write: boolean;
		selected: Engine[];
	},
) {
	const { settings, write, selected } = options;
	const hasLint = selected.includes("golangci-lint");
	const hasAnalyzer = selected.includes("analyzer");

	if (write) {
		for (const pass of Array.from({ length: passes }).keys()) {
			if (hasLint) {
				lint(project, "fix");
			}

			const changed =
				hasAnalyzer && fixSpacing(analyze(project, settings), project);

			if (!changed && (!hasLint || pass > 0)) {
				break;
			}
		}
	}

	if (hasLint) {
		lint(project, "check");
	}

	if (!hasAnalyzer) {
		return;
	}

	const issues = analyze(project, settings);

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

		inspect(project, { settings, write: options.write, selected });
	}
}
