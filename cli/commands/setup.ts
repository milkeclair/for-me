import { copy } from "../installer/copy";
import { install } from "../installer/install";
import { select } from "../prompts/select";
import { targets } from "../targets";

const usage =
	"forme [add|update] [github|github/pr|github/issue|typescript|typescript/biome|typescript/compiler ...] [--force]\nforme check [typescript|typescript/biome|typescript/compiler ...] [--write]";

export async function setup(command: string | undefined, args: string[]) {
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
		names.push("github", "typescript");
	}

	if (command && !names.length) {
		throw Error(usage);
	}

	const { engines, templates } = targets(names);

	if (engines.length) {
		install({ update, engines });
	}

	copy({ targets: templates, force, update });
}
