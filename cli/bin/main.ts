#!/usr/bin/env node
import { runChecks } from "../commands/check";
import { setup } from "../commands/setup";
import { why } from "../commands/why";

async function main() {
	const [command, ...args] = process.argv.slice(2);

	if (command === "check") {
		runChecks(args);

		return;
	}

	if (command === "why") {
		why(args);

		return;
	}

	await setup(command, args);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
