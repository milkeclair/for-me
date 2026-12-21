import { copy } from "../installer/copy";
import { install } from "../installer/install";
import { select } from "../prompts/select";

const usage =
	"forme [add|update] [github|github/pr|github/issue|biome|typescript ...] [--force]\nforme check [--write]";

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
		names.push("github", "biome", "typescript");
	}

	const targets = names.flatMap((name) =>
		name === "github" ? ["github/pr", "github/issue"] : [name],
	);

	if (
		(command && !targets.length) ||
		targets.some(
			(name) =>
				!["github/pr", "github/issue", "biome", "typescript"].includes(name),
		)
	) {
		throw Error(usage);
	}

	if (targets.includes("biome") || targets.includes("typescript")) {
		install({ update, typescript: targets.includes("typescript") });
	}

	copy({ targets, force, update });
}
