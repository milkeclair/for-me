import type { Graph } from "../graph/inspect";

export function authored({ modules }: Pick<Graph, "modules">) {
	return [...modules]
		.filter(([, item]) => !item.isGenerated)
		.map(([, item]) => item.index);
}
