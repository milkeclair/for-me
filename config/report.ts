import type { Level } from "./levels";

export interface Finding {
	rule: string;
	file: string;
	message: string;
	info?: boolean;
	insert?: number;
}

export function report(
	settings: { levels: Map<string, Level> },
	findings: Finding[],
) {
	for (const { rule, file, message, info } of findings) {
		const level = settings.levels.get(rule) ?? (info ? "info" : "error");

		if (level === "off") {
			continue;
		}

		console.error(`${file}  ${level}  ${rule}\n  ${message}`);

		if (level === "error") {
			process.exitCode = 1;
		}
	}
}
