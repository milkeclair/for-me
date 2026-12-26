import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { checkPath } from "../../tooling/installation/checkPath";

const templates = [
	{ group: "github/pr", file: "pull_request_template.md" },
	{ group: "github/issue", file: "ISSUE_TEMPLATE/bug.yml" },
	{ group: "github/issue", file: "ISSUE_TEMPLATE/proposal.yml" },
];

type Options = { targets: string[]; force: boolean; update: boolean };

export const copy = ({ targets, force, update }: Options) => {
	for (const { group, file } of templates) {
		const target = `.github/${file}`;
		const exists = existsSync(target);

		if (!targets.includes(group) || (update && !exists)) {
			continue;
		}

		for (const path of new Set([".github", dirname(target), target])) {
			checkPath(path);
		}

		const name = file.split("/").pop();
		const source = new URL(`../${group}/${name}`, import.meta.url);
		const content = readFileSync(source, "utf8");

		if (exists && (!force || readFileSync(target, "utf8") === content)) {
			console.log("保持", target);
			continue;
		}

		mkdirSync(dirname(target), { recursive: true });
		writeFileSync(target, content, { flag: force ? "w" : "wx" });
		console.log("配置", target);
	}
};
