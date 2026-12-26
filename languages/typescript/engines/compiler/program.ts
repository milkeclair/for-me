import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { Program } from "typescript/sync";
import type { Finding } from "../../../../tooling/diagnostics/report";
import { diagnostics } from "./diagnostics";

export const analyze = (
	project: string,
	inspect: (program: Program) => Finding[],
) => {
	const local = createRequire(resolve("package.json"));
	const { API }: typeof import("typescript/sync") = local("typescript/sync");
	const api = new API();

	try {
		const config = api.parseConfigFile(resolve(project));

		if (config.errors.length) {
			return diagnostics(config.errors);
		}

		const program = api.createProgram(config.fileNames, config.options);

		return inspect(program);
	} finally {
		api.close();
	}
};
