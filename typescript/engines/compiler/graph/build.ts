import { relative } from "node:path";
import type { Program } from "typescript/sync";
import { imports } from "./imports";

interface Edge {
	target: string;
	names: string[];
}

export interface Module {
	exports: string[];
	edges: Edge[];
	packages: Set<string>;
}

function inspect(program: Program, file: string): Module {
	const source = program.getSourceFile(file);

	if (!source) {
		throw Error(`ソースを取得できません。 ${file}`);
	}

	const checker = program.getProject().checker;
	const symbol = checker.getSymbolOfSourceFile(file);
	const exported = symbol
		? checker.getExportsOfModule(symbol).map((item) => item.name)
		: [];
	const edges: Edge[] = [];
	const packages = new Set<string>();

	for (const link of imports(source)) {
		const resolved = program.getResolvedModuleFromModuleSpecifier(
			link.source,
			file,
		);

		if (!resolved || resolved.isExternalLibraryImport) {
			packages.add(link.source.text);
		} else {
			edges.push({
				target: relative(process.cwd(), resolved.resolvedFileName),
				names: link.names,
			});
		}
	}

	return { exports: exported, edges, packages };
}

export function build(program: Program) {
	const modules = new Map<string, Module>();

	for (const file of program.getSourceFileNames()) {
		const name = relative(process.cwd(), file);

		if (
			name.startsWith("../") ||
			name.includes("node_modules/") ||
			!/\.[cm]?[jt]sx?$/.test(name) ||
			/\.d\.[cm]?ts$/.test(name)
		) {
			continue;
		}

		modules.set(name, inspect(program, file));
	}

	return modules;
}
