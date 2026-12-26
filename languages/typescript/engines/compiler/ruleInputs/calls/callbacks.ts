import * as is from "typescript/ast/is";
import { functions } from "../../references/functions";
import type { FileIndex } from "../../references/indexFile";
import { location } from "../../references/location";

export const callbacks = (index: FileIndex) => {
	const positions: string[] = [];
	const { checker } = index;

	for (const fn of functions(index)) {
		if (!(is.isArrowFunction(fn) || is.isFunctionExpression(fn))) {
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
			positions.push(location(fn));
		}
	}

	return positions;
};
