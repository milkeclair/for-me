import { existsSync, readFileSync } from "node:fs";
import { matchesGlob } from "node:path";

function paths(value: unknown): string[] {
	if (typeof value === "string") {
		return [value.replace(/^\.\//, "")];
	}

	if (value && typeof value === "object") {
		return Object.values(value).flatMap(paths);
	}

	return [];
}

export function entries(files: Iterable<string>, extra: string[]) {
	const manifest = existsSync("package.json")
		? JSON.parse(readFileSync("package.json", "utf8"))
		: {};
	const patterns = paths([
		manifest.main,
		manifest.exports,
		manifest.bin,
		extra,
	]);
	const production = new Set<string>();
	const tests = new Set<string>();

	for (const file of files) {
		if (/(^|\/)(__tests__|tests?)\/|\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) {
			tests.add(file);
		} else if (patterns.some((pattern) => matchesGlob(file, pattern))) {
			production.add(file);
		}
	}

	if (!production.size) {
		throw Error(
			"本番の入口を特定できません。forme.json の typescript.entries にソースのパスを指定してください。",
		);
	}

	return { production, tests };
}
