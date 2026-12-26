import { join } from "node:path";

const rule = (message: string) => {
	return message.includes("declaration uses `sorry`")
		? "lean/sorry"
		: "lean/lint";
};

export const findings = (project: string, log: string) => {
	const results = [];
	const lines = log.split(/\r?\n/);

	for (const line of lines) {
		const match = /^(warning|error): (.+?\.lean):(\d+):(\d+): (.*)$/.exec(line);

		if (!match) {
			continue;
		}

		const [, severity, path, row, column, message] = match;
		results.push({
			file: `${join(project, path)}:${row}:${column}`,
			rule: severity === "warning" ? rule(message) : "lean/build",
			message,
		});
	}

	if (results.length) {
		return results;
	}

	const reason =
		lines.find((line) => line.startsWith("error:")) ??
		"Lake の検査に失敗しました。";

	return [{ file: project, rule: "lean/build", message: reason }];
};
