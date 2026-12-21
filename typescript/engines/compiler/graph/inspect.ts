import type { Program } from "typescript/sync";
import type { Settings } from "../../../config/load";
import { build } from "./build";
import { entries } from "./entries";
import { traverse } from "./traverse";

export function inspect(program: Program, settings: Settings) {
	const modules = build(program);
	const roots = entries(modules.keys(), settings);

	const types = program.getCompilerOptions().types ?? [];

	return {
		types,
		groups: settings.groups,
		modules,
		roots,
		production: traverse(modules, roots.production),
		tests: traverse(modules, roots.tests),
	};
}

export type Graph = ReturnType<typeof inspect>;
