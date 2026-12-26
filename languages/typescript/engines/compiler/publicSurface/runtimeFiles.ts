import type { Graph } from "../graph/inspect";

export const runtimeFiles = ({
	modules,
	roots,
}: Pick<Graph, "modules" | "roots">) => {
	// 未使用ファイル検査の到達集合は import type の先も含む。
	const reachable = new Set(roots.production);

	for (const file of reachable) {
		for (const edge of modules.get(file)?.edges ?? []) {
			if (
				!edge.typeOnly &&
				!roots.tests.has(edge.target) &&
				!roots.helpers.has(edge.target)
			) {
				reachable.add(edge.target);
			}
		}
	}

	const sources = [...modules].filter(
		([file, item]) =>
			!item.isGenerated && !roots.tests.has(file) && !roots.helpers.has(file),
	);

	const tests = [...modules].filter(
		([file, item]) =>
			!item.isGenerated && (roots.tests.has(file) || roots.helpers.has(file)),
	);

	return { sources, reachable, tests };
};
