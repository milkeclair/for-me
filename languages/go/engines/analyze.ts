import { execFileSync } from "node:child_process";
import { delimiter, join } from "node:path";
import type { Finding } from "../../../config/report";
import { evaluate } from "../../../policies/evaluate";
import { generated } from "../../../policies/generated";
import type { Fact } from "../../../policies/subject";
import { executable } from "../../../runtime/executable";
import type { load } from "../config/load";

interface Analysis {
	facts: (Fact["subject"] & { file: string; insert?: number; id: number })[];
	findings: Finding[];
}

const maxBuffer = 134_217_728;

export function analyze(
	cwd: string,
	settings: Pick<ReturnType<typeof load>, "options" | "levels">,
) {
	// go/packages は標準ライブラリの言語版を調べるときだけモジュールの自動選択を無効にする。
	const root = execFileSync("go", ["env", "GOROOT"], {
		cwd,
		encoding: "utf8",
	}).trim();
	const path = [join(root, "bin"), process.env.PATH].join(delimiter);
	const output = execFileSync(executable("analyzer"), [], {
		cwd,
		env: { ...process.env, PATH: path, GOTOOLCHAIN: "local" },
		input: JSON.stringify(settings.options),
		encoding: "utf8",
		maxBuffer,
	});
	const { facts, findings }: Analysis = JSON.parse(output);

	const located = (facts ?? []).map(({ file, insert, ...subject }) => ({
		file,
		insert,
		subject,
	}));

	const outputs = settings.options.generated;
	const diagnostics = (findings ?? []).filter(
		({ rule, file }) => rule.startsWith("unused/") || !generated(file, outputs),
	);

	return [...diagnostics, ...evaluate(located, outputs)].filter(
		({ rule }) => settings.levels.get(rule) !== "off",
	);
}
