import { generated } from "../generated";
import type { Graph } from "../graph/inspect";

export function authored({ modules }: Pick<Graph, "modules">) {
	return [...modules]
		.filter(([file]) => !generated(file))
		.map(([, item]) => item.index);
}
