import type { Graph } from "../graph/inspect";

export const authored = ({ modules }: Pick<Graph, "modules">) => {
	return [...modules]
		.filter(([, item]) => !item.isGenerated)
		.map(([, item]) => item.index);
};
