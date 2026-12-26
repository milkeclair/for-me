import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const temporary = <T>(
	config: { file: string; content: string; directory?: string },
	run: (path: string) => T,
) => {
	const folder = mkdtempSync(
		join(config.directory ?? tmpdir(), ".forme-config-"),
	);

	try {
		const path = join(folder, config.file);
		writeFileSync(path, config.content);

		return run(path);
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
};
