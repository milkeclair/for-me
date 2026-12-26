import type { Module } from "./build";

export const traverse = (
	modules: ReadonlyMap<string, Pick<Module, "edges" | "packages">>,
	entries: Set<string>,
) => {
	const reachable = new Set(entries);
	const references = new Map<string, Set<string>>();
	const packages = new Set<string>();

	for (const file of reachable) {
		const item = modules.get(file);

		if (!item) {
			continue;
		}

		for (const path of item.packages) {
			packages.add(path);
		}

		for (const { target, names } of item.edges) {
			reachable.add(target);
			const used = references.get(target) ?? new Set<string>();

			for (const name of names) {
				used.add(name);
			}

			references.set(target, used);
		}
	}

	return { reachable, references, packages };
};
