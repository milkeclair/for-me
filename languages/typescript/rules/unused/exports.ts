import type { Finding } from "../../../../tooling/diagnostics/report";

import type { Graph } from "../../engines/compiler/graph/inspect";

const uses = (names: Set<string> | undefined, key: string) => {
	return names?.has("*") || names?.has(key);
};

export const unusedExports = ({
	modules,
	roots: { published },
	production,
	tests,
}: Omit<Graph, "roots"> & { roots: Pick<Graph["roots"], "published"> }) => {
	const findings: Finding[] = [];

	for (const [file, item] of modules) {
		if (!production.reachable.has(file) || published.has(file)) {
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
};
