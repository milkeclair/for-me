export const paths = (value: unknown): string[] => {
	if (value === undefined) {
		return [];
	}

	if (
		!Array.isArray(value) ||
		!value.every((item) => typeof item === "string" && item.length > 0)
	) {
		throw Error("パスの配列を指定してください。");
	}

	return value;
};
