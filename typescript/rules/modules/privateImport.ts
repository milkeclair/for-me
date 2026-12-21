import type { Finding } from "../../diagnostic";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { owner } from "../../engines/compiler/modules/owner";

export function privateImport({
	modules,
	project: { groups },
}: Pick<Graph, "modules" | "project">) {
	const findings: Finding[] = [];

	for (const [file, { edges }] of modules) {
		const source = owner(groups, file);

		for (const { target } of edges) {
			const boundary = owner(groups, target);

			if (
				modules.has(target) &&
				!boundary.public &&
				source.name !== boundary.name
			) {
				findings.push({
					rule: "modules/privateImport",
					file,
					message: `${target} は ${boundary.name} 内部の実装です。直下の公開ファイルを参照してください。`,
				});
			}
		}
	}

	return findings;
}
