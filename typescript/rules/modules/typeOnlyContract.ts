import { basename } from "node:path";
import { generated } from "../../engines/compiler/graph/generated";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { typeOnly } from "../../engines/compiler/graph/typeOnly";

export function typeOnlyContract({ modules }: Pick<Graph, "modules">) {
	return [...modules].flatMap(([file, { index }]) => {
		if (
			basename(file) !== "contracts.ts" ||
			generated(file) ||
			index.source.statements.every(typeOnly)
		) {
			return [];
		}

		return [
			{
				file,
				rule: "modules/typeOnlyContract",
				message:
					"contracts.ts には型宣言と型専用の import・export だけを置いてください。",
			},
		];
	});
}
