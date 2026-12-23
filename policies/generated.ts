import { relative } from "node:path";

export function generated(file: string, outputs: string[]) {
	const path = relative(
		process.cwd(),
		file.replace(/:\d+:\d+$/, ""),
	).replaceAll("\\", "/");

	return outputs.some((entry) =>
		entry.endsWith("/") ? path.startsWith(entry) : path === entry,
	);
}
