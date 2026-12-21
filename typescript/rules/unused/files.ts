import type { Finding } from "../../diagnostic";
import type { Graph } from "../../engines/compiler/graph/inspect";

export function unusedFiles({ modules, roots, production, tests }: Graph) {
	const findings: Finding[] = [];

	for (const file of modules.keys()) {
		if (production.reachable.has(file) || roots.tests.has(file)) {
			continue;
		}

		findings.push({
			file,
			rule: "unused/files",
			message: tests.reachable.has(file)
				? "テストからのみ参照されています。"
				: "どの入口からも参照されていません。",
		});
	}

	return findings;
}
