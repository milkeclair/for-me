import type { CallExpression } from "typescript/ast";
import type { Checker } from "typescript/sync";
import type { Aggregation } from "../../../../../tooling/policies/inventory";
import { original } from "../references/original";

export function producer(
	checker: Checker,
	report: Pick<Aggregation, "sources" | "types">,
) {
	return (call: CallExpression, mode: Mode) => {
		const symbol = original(
			checker,
			checker.getSymbolAtLocation(call.expression),
		);
		const type = checker.getTypeAtLocation(call);
		const value = mode === "array" ? type.getNumberIndexType() : type;

		if (
			!symbol ||
			!value?.isObjectType() ||
			value.isTupleType() ||
			!value.getProperties().length
		) {
			return false;
		}

		report.sources.push(String(symbol.id));
		report.types.push(String(value.id));

		return true;
	};
}

export type Mode = "array" | "item";
