#!/usr/bin/env node
import { copy } from "./installer/copy";
import { install } from "./installer/install";
import { select } from "./prompts/select";

const usage =
	"forme [add|update] [github|github/pr|github/issue|biome ...] [--force]";

async function main() {
	const [command, ...args] = process.argv.slice(2);

	if (command === "--help" || command === "-h") {
		console.log(usage);

		return;
	}

	if (command && command !== "add" && command !== "update") {
		throw Error(usage);
	}

	const force = args.includes("--force");
	const update = command === "update";
	const names = command
		? args.filter((arg) => arg !== "--force")
		: await select();

	if (update && !names.length) {
		names.push("github", "biome");
	}

	const targets = names.flatMap((name) =>
		name === "github" ? ["github/pr", "github/issue"] : [name],
	);

	if (
		(command && !targets.length) ||
		targets.some(
			(name) => !["github/pr", "github/issue", "biome"].includes(name),
		)
	) {
		throw Error(usage);
	}

	if (targets.includes("biome")) {
		install(update);
	}

	copy({ targets, force, update });
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
