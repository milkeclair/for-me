import type { Level } from "../config/levels";
import type { Boundary } from "../policies/explain";

export interface Finding {
	rule: string;
	file: string;
	message: string;
	info?: boolean;
	insert?: number;
}

interface Origin {
	language: "typescript" | "go" | "cli";
	project: string;
	levels?: Map<string, Level>;
	isLinter?: boolean;
}

interface Diagnostic {
	language: Origin["language"];
	project: string;
	rule: string;
	file: string;
	level: Exclude<Level, "off">;
	message: string;
}

function severity(
	issue: Pick<Finding, "info" | "rule">,
	origin: Pick<Origin, "levels">,
) {
	return origin.levels?.get(issue.rule) ?? (issue.info ? "info" : "error");
}

function printIssue(issue: Finding, origin: Origin) {
	const { file, rule, message } = issue;

	if (origin.isLinter) {
		console.error(`${file}: ${message} (${rule})`);

		return;
	}

	if (origin.language === "cli") {
		console.error(message);

		return;
	}

	console.error(`${file}  ${severity(issue, origin)}  ${rule}\n  ${message}`);
}

export function createReport(isJson: boolean) {
	const diagnostics: Diagnostic[] = [];
	const boundaries: (Boundary & Pick<Origin, "language" | "project">)[] = [];

	function record(
		origin: Pick<Origin, "language" | "project">,
		items: Boundary[],
	) {
		if (isJson) {
			for (const item of items) {
				boundaries.push({
					...item,
					language: origin.language,
					project: origin.project,
				});
			}
		}
	}

	function report(origin: Origin, findings: Finding[]) {
		const { language, project } = origin;

		for (const issue of findings) {
			const { rule, file, message } = issue;
			const level = severity(issue, origin);

			if (level === "off") {
				continue;
			}

			const diagnostic: Diagnostic = {
				language,
				project,
				level,
				rule,
				file,
				message,
			};

			if (isJson) {
				diagnostics.push(diagnostic);
			} else {
				printIssue(issue, origin);
			}

			if (level === "error") {
				process.exitCode = 1;
			}
		}
	}

	function flush() {
		if (isJson) {
			console.log(JSON.stringify({ diagnostics, boundaries }));
		}
	}

	return { report, record, flush };
}

export type Reporter = ReturnType<typeof createReport>;
