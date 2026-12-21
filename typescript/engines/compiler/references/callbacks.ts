import * as is from "typescript/ast/is";
import type { Finding } from "../../../diagnostic";
import type { Graph } from "../graph/inspect";
import { functions } from "./functions";
import type { FileIndex } from "./indexFile";
import { location } from "./location";

function external(index: FileIndex) {
	const positions: string[] = [];
	const { checker } = index;

	for (const fn of functions(index)) {
		if (
			fn.parameters.length <= 2 ||
			!(is.isArrowFunction(fn) || is.isFunctionExpression(fn))
		) {
			continue;
		}

		const context = checker.getContextualType(fn);
		const fixed = context?.getCallSignatures().some((signature) => {
			const path = String(signature.declaration?.path);

			return (
				signature.parameters.length >= fn.parameters.length &&
				/\.d\.[cm]?ts$/.test(path)
			);
		});

		if (fixed) {
			positions.push(location(fn, fn.parameters.pos - 1));
		}
	}

	return positions;
}

export function callbacks(graph: Pick<Graph, "modules">, findings: Finding[]) {
	const rule = "functions/parameterObject";

	if (!findings.some((item) => item.rule === rule)) {
		return findings;
	}

	const fixed = new Set(
		[...graph.modules.values()].flatMap((item) => external(item.index)),
	);

	return findings.filter((item) => item.rule !== rule || !fixed.has(item.file));
}
