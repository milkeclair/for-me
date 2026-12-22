import { dirname, normalize, sep } from "node:path";
import type { Graph } from "../graph/inspect";

function path(directory: string) {
	const value = normalize(directory).split(sep).join("/").replace(/\/$/, "");

	return value === "." ? "" : value;
}

export function imports({ modules, project, roots }: Graph) {
	const groups = project.groups.map(path);

	const facts = [];

	for (const [file, { edges }] of modules) {
		const source = path(dirname(file));
		const test = roots.tests.has(file) || roots.helpers.has(file);

		for (const { target, typeOnly } of edges) {
			if (!modules.has(target)) {
				continue;
			}

			facts.push({
				kind: "import",
				file,
				source,
				test,
				groups,
				target: path(dirname(target)),
				external: roots.published.has(target),
				typeOnly,
			});
		}
	}

	return facts;
}
