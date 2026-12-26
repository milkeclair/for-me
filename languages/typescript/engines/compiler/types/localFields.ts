import type { Symbol as Field, Type } from "typescript/sync";
import { generated } from "../../../../../tooling/policies/generated";

const cache = new WeakMap<Type, readonly Field[]>();

export const localFields = (type: Type, outputs: string[]) => {
	const saved = cache.get(type);

	if (saved) {
		return saved;
	}

	if (
		!(type.isObjectType() || type.isIntersectionType()) ||
		type.isTupleType() ||
		type.isMappedType()
	) {
		return [];
	}

	const fields = type.getProperties().filter((field) =>
		field.declarations.some((item) => {
			const file = String(item.path);

			return (
				!/[\\/]node_modules[\\/]/.test(file) &&
				!/\.d\.[cm]?ts$/.test(file) &&
				!generated(file, outputs)
			);
		}),
	);
	cache.set(type, fields);

	return fields;
};
