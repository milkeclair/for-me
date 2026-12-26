import { normalize, sep } from "node:path";
import type { Fact } from "../../../../../tooling/policies/subject";
import type { Graph } from "../graph/inspect";

const path = (input: string) => {
	const value = normalize(input).split(sep).join("/").replace(/\/$/, "");

	return value === "." ? "" : value;
};

export const imports = ({ modules, project, roots }: Graph) => {
	const groups = project.groups.map(path);

	const facts: Fact[] = [];

	for (const [file, { edges }] of modules) {
		const source = path(file);
		const test = roots.tests.has(file) || roots.helpers.has(file);

		for (const { target, typeOnly } of edges) {
			if (!modules.has(target)) {
				continue;
			}

			facts.push({
				file,
				subject: {
					kind: "fileImport",
					source,
					test,
					groups,
					target: path(target),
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
};
