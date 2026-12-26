import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

interface Edit {
	file: string;
	insert?: number;
}

export const fixSpacing = (findings: Edit[], directory = ".") => {
	const changes = new Map<string, Set<number>>();

	for (const { file, insert } of findings) {
		if (!insert) {
			continue;
		}

		const path = resolve(directory, file.replace(/:\d+:\d+$/, ""));
		const lines = changes.get(path) ?? new Set<number>();
		lines.add(insert);
		changes.set(path, lines);
	}

	for (const [file, positions] of changes) {
		const source = readFileSync(file, "utf8");
		const newline = source.includes("\r\n") ? "\r\n" : "\n";
		const lines = source.split(newline);

		for (const line of [...positions].sort((first, second) => second - first)) {
			lines.splice(line - 1, 0, "");
		}

		writeFileSync(file, lines.join(newline));
	}

	return changes.size > 0;
};
