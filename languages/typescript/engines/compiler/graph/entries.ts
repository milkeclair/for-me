import { matchesGlob } from "node:path";
import type { Settings } from "../../../config/load";
import { manifest } from "./manifest";

function paths(value: unknown): string[] {
	if (typeof value === "string") {
		return [value.replace(/^\.\//, "")];
	}

	return value && typeof value === "object"
		? Object.values(value).flatMap(paths)
		: [];
}

function matches(patterns: unknown) {
	const globs = paths(patterns);

	return (file: string) => globs.some((pattern) => matchesGlob(file, pattern));
}

export function entries(files: Iterable<string>, settings: Settings["roots"]) {
	const pkg = manifest();
	const published = matches([pkg.exports, settings.publicEntries]);
	const visible = matches(settings.moduleExports);
	const executable = matches([pkg.main, pkg.bin, settings.entries]);
	const test = matches(settings.testEntries);

	const roots = {
		visible: new Set<string>(),
		production: new Set<string>(),
		tests: new Set<string>(),
		helpers: new Set<string>(),
		published: new Set<string>(),
	};

	for (const file of files) {
		if (published(file)) {
			roots.published.add(file);
		}

		if (roots.published.has(file) || visible(file)) {
			roots.visible.add(file);
		}

		if (roots.published.has(file) || executable(file)) {
			roots.production.add(file);
		} else if (test(file) || /\.(test|spec)\.[cm]?[jt]sx?$/.test(file)) {
			roots.tests.add(file);
		} else if (/(^|\/)(__tests__|tests?)\//.test(file)) {
			roots.helpers.add(file);
		}
	}

	if (!roots.production.size) {
		throw Error(
			"本番の入口を特定できません。forme.json の typescript.entries にソースのパスを指定してください。",
		);
	}

	return roots;
}
