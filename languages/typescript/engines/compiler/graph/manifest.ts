import { existsSync, readFileSync } from "node:fs";

interface Manifest {
	main?: string;
	exports?: unknown;
	bin?: string | Record<string, string>;
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
	scripts?: Record<string, string>;
}

export const manifest = (file = "package.json") => {
	const pkg: Manifest = existsSync(file)
		? JSON.parse(readFileSync(file, "utf8"))
		: {};

	return {
		bin: pkg.bin,
		main: pkg.main,
		exports: pkg.exports,
		scripts: pkg.scripts,
		dependencies: { ...pkg.dependencies, ...pkg.devDependencies },
	};
};
