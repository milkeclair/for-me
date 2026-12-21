import type { Program } from "typescript/sync";
import { build } from "./build";
import { entries } from "./entries";
import { traverse } from "./traverse";

export function inspect(program: Program, patterns: string[]) {
	const modules = build(program);
	const roots = entries(modules.keys(), patterns);

	const types = program.getCompilerOptions().types ?? [];

	return {
		types,
		modules,
		roots,
		production: traverse(modules, roots.production),
		tests: traverse(modules, roots.tests),
	};
}

export type Graph = ReturnType<typeof inspect>;
