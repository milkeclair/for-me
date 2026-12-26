import type { CallExpression, Node } from "typescript/ast";
import * as is from "typescript/ast/is";
import type { Checker } from "typescript/sync";
import type { GenerationPath } from "../../../../../tooling/policies/inventory";
import { original } from "../references/original";
import { unwrap } from "../references/unwrap";

function origin(checker: Checker, expression: Node) {
	const seen = new Set<Node>();

	function follow(node: Node): ReturnType<typeof original> {
		if (seen.has(node)) {
			return;
		}

		seen.add(node);
		const symbol = original(checker, checker.getSymbolAtLocation(node));
		const decl = symbol?.valueDeclaration?.resolve();

		if (
			decl &&
			is.isVariableDeclaration(decl) &&
			decl.initializer &&
			decl.parent.getText().startsWith("const ")
		) {
			const source = unwrap(decl.initializer);

			if (is.isIdentifier(source) || is.isPropertyAccessExpression(source)) {
				return follow(source);
			}
		}

		return symbol;
	}

	return follow(unwrap(expression));
}

export function producer(
	checker: Checker,
	report: Pick<GenerationPath, "sources" | "types">,
) {
	return (call: CallExpression, mode: Mode) => {
		const symbol = origin(checker, call.expression);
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
