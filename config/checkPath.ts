import { lstatSync } from "node:fs";

export function checkPath(path: string) {
	try {
		if (lstatSync(path).isSymbolicLink()) {
			throw Error(`リンク先への書き込みを中止しました。 ${path}`);
		}
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === "ENOENT") {
			return;
		}

		throw error;
	}
}
