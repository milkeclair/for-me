import { relative } from "node:path";
import type { Fact } from "../../../../../tooling/policies/subject";
import type { Graph } from "../graph/inspect";
import { authored } from "../references/authored";
import { forwarding } from "../references/forwarding";
import { calls } from "./calls";
import { helpers } from "./helpers";
import { identifiers } from "./identifiers";
import { imports } from "./imports";
import { lines } from "./lines";
import { shapes } from "./shapes";
import { spacing } from "./spacing";
import { usage } from "./usage";

export function collect(graph: Graph) {
	const files = authored(graph);

	return [
		...files.flatMap<Fact>((index) => [
			{
				file: relative(process.cwd(), index.source.fileName),
				subject: { kind: "file", lines: lines(index.source) },
			},
			...identifiers(index),
			...calls(index),
			...spacing(index),
			...forwarding(index),
		]),
		...helpers(graph),
		...imports(graph),
		...shapes(graph),
		...usage(graph),
	];
}
