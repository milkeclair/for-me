import { paths } from "./paths";

export const generated = (value: unknown) => {
	return paths(value).map((entry) => {
		const path = entry
			.replaceAll("\\", "/")
			.replace(/^\.\//, "")
			.replace(/\/\*\*$/, "/");
		const segments = path.split("/");

		if (
			!path ||
			path.startsWith("/") ||
			path.includes("//") ||
			segments.includes("..") ||
			segments.includes(".") ||
			/[!*?{}[\]:]/.test(path)
		) {
			throw Error(
				`generated には相対ファイル名または末尾が / のディレクトリを指定してください: ${entry}`,
			);
		}

		return path;
	});
};
