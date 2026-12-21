import type { Finding } from "../../diagnostic";

import type { Graph } from "../../engines/compiler/graph/inspect";

function uses(names: Set<string> | undefined, key: string) {
	return names?.has("*") || names?.has(key);
}

export function unusedExports({ modules, roots, production, tests }: Graph) {
	const findings: Finding[] = [];

	for (const [file, item] of modules) {
		if (!production.reachable.has(file) || roots.published.has(file)) {
			continue;
		}

		for (const key of item.exports) {
			if (uses(production.references.get(file), key)) {
				continue;
			}

			const reason = uses(tests.references.get(file), key)
				? "テストからのみ参照されています。"
				: "参照されていません。";
			findings.push({
				rule: "unused/exports",
				file,
				message: `${key} は${reason}`,
			});
		}
	}

	return findings;
}
