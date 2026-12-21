import type { Settings } from "./config/load";

export interface Finding {
	rule: string;
	file: string;
	message: string;
	info?: boolean;
}

export function report(
	settings: Pick<Settings, "levels">,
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
