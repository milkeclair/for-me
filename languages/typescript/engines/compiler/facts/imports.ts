import { dirname, normalize, sep } from "node:path";
import type { Fact } from "../../../../../policies/subject";
import type { Graph } from "../graph/inspect";

function path(directory: string) {
	const value = normalize(directory).split(sep).join("/").replace(/\/$/, "");

	return value === "." ? "" : value;
}

export function imports({ modules, project, roots }: Graph) {
	const groups = project.groups.map(path);

	const facts: Fact[] = [];

	for (const [file, { edges }] of modules) {
		const source = path(dirname(file));
		const test = roots.tests.has(file) || roots.helpers.has(file);

		for (const { target, typeOnly } of edges) {
			if (!modules.has(target)) {
				continue;
			}

			facts.push({
				file,
				subject: {
					kind: "import",
					source,
					test,
					groups,
					target: path(dirname(target)),
					visibility: {
						entry: roots.published.has(target),
						declared: roots.visible.has(target),
					},
					typeOnly: typeOnly ?? false,
				},
			});
		}
	}

	return facts;
}
