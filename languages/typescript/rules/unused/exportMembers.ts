import type { Finding } from "../../../../tooling/diagnostics/report";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { objects } from "../../engines/compiler/references/objects";

const missing = (
	used: Set<string>,
	item: ReturnType<typeof objects>[number],
) => {
	const prefix = `${item.key}.`;

	if (
		used.has(`${prefix}*`) ||
		![...used].some((name) => name.startsWith(prefix))
	) {
		return [];
	}

	return item.fields
		.map((field) => prefix + field.name)
		.filter((name) => !used.has(name));
};

export const exportMembers = (graph: Graph) => {
	const findings: Finding[] = [];

	for (const [file, item] of graph.modules) {
		const used = graph.production.references.get(file);

		if (!used || used.has("*") || graph.roots.published.has(file)) {
			continue;
		}

		const missingKeys = objects(item.index).flatMap((entry) =>
			missing(used, entry),
		);

		for (const member of missingKeys) {
			const test = graph.tests.references.get(file);
			const reason = test?.has(member)
				? "テストからのみ参照されています。"
				: "本番から参照されていません。";
			findings.push({
				file,
				rule: "unused/exportMembers",
				message: `${member} は${reason}`,
			});
		}
	}

	return findings;
};
