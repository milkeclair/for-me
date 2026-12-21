#!/usr/bin/env node
import { check } from "../typescript/check";
import { setup } from "./commands/setup";

async function main() {
	const [command, ...args] = process.argv.slice(2);

	if (command === "check") {
		if (args.some((arg) => arg !== "--write")) {
			throw Error("forme check [--write]");
		}

		check({ write: args.includes("--write") });

		return;
	}

	await setup(command, args);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
