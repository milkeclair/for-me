import type { Program } from "typescript/sync";
import type { Settings } from "../../../config/load";
import { build } from "./build";
import { entries } from "./entries";
import { traverse } from "./traverse";

export const inspect = (
	program: Program,
	settings: Pick<Settings, "roots" | "modules">,
) => {
	const modules = build(program, settings.roots.generated);
	const roots = entries(modules.keys(), settings.roots);

	const types = program.getCompilerOptions().types ?? [];

	return {
		project: { types, groups: settings.modules.groups },
		modules,
		roots,
		production: traverse(modules, roots.production),
		tests: traverse(modules, roots.tests),
	};
};

export type Graph = ReturnType<typeof inspect>;
