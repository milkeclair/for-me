import { dirname, join, normalize, relative, sep } from "node:path";

export function owner(groups: string[], file: string) {
	const directory = dirname(file);
	const group = groups
		.map((root) => normalize(join(root, ".")).replace(/[\\/]$/, ""))
		.filter(
			(root) =>
				directory === root || directory.startsWith(root + sep) || root === ".",
		)
		.sort((first, second) => second.length - first.length)[0];

	if (!group) {
		return { name: ".", public: true };
	}

	const child = relative(group, directory).split(sep)[0];
	const name = join(group, child);

	return { name, public: directory === name };
}
