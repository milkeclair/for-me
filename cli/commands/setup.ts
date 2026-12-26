import { install as installGo } from "../../languages/go/install";
import { installLean } from "../../languages/lean/install";
import { install } from "../../languages/typescript/install";
import { copy } from "../installer/copy";
import { select } from "../prompts/select";
import { targets } from "./targets";

const engineNames = [
	"typescript",
	"typescript/biome",
	"typescript/compiler",
	"go",
	"go/golangci-lint",
	"go/analyzer",
	"lean",
	"lean/lake",
].join("|");
const templateNames = "github|github/pr|github/issue";
const usage = [
	`forme [add|update] [${templateNames}|${engineNames} ...] [--force]`,
	`forme check [${engineNames} ...] [--write] [--json]`,
	"forme why <規約名>  例: forme why naming/wordCount",
].join("\n");

export const setup = async (command: string | undefined, args: string[]) => {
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
		names.push("github", "typescript", "go");
	}

	if (command && !names.length) {
		throw Error(usage);
	}

	const { typescript, templates, go, lean } = targets(names);

	if (typescript.length) {
		install({ update, engines: typescript });
	}

	if (go.length) {
		installGo(go, update);
	}

	if (lean && !update) {
		installLean();
	}

	copy({ targets: templates, force, update });
};
