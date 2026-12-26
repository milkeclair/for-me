import { basename } from "node:path";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { typeOnly } from "../../engines/compiler/graph/typeOnly";

export const typeOnlyContract = ({ modules }: Pick<Graph, "modules">) => {
	return [...modules].flatMap(([file, { index, isGenerated }]) => {
		if (
			basename(file) !== "contracts.ts" ||
			isGenerated ||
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
};
