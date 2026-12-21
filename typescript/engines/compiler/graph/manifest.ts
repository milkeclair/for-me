import { existsSync, readFileSync } from "node:fs";

interface Manifest {
	main?: string;
	exports?: unknown;
	bin?: string | Record<string, string>;
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
	scripts?: Record<string, string>;
}

export function manifest(file = "package.json"): Manifest {
	return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
}
