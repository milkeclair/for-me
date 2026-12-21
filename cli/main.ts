#!/usr/bin/env node
import { check } from "../typescript/check";
import { setup } from "./commands/setup";
import { targets } from "./targets";

async function main() {
	const [command, ...args] = process.argv.slice(2);

	if (command === "check") {
		const names = args.filter((arg) => arg !== "--write");
		const { engines, templates } = targets(names);

		if (templates.length) {
			throw Error(
				"check の対象は typescript、typescript/biome、typescript/compiler です。",
			);
		}

		check({
			write: args.includes("--write"),
			engines: names.includes("typescript") ? [] : engines,
		});

		return;
	}

	await setup(command, args);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
