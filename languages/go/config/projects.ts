import { posix } from "node:path";
import { type Intent, intents } from "../../../tooling/config/intent";

export function projectIntents(projects: string[], value: unknown) {
	const perProject = new Map(
		projects.map((project) => [project, new Map<string, Intent>()]),
	);

	for (const [directory, intent] of intents(value)) {
		if (projects.length === 1) {
			perProject.get(projects[0])?.set(directory, intent);
			continue;
		}

		// 親モジュールとネストした go.mod があれば、より深い方だけが所有する。
		const roots = projects.map((project) => ({
			project,
			root: posix.normalize(project.replaceAll("\\", "/")).replace(/\/$/, ""),
		}));
		const owner = roots
			.filter(
				({ root }) =>
					root === "." ||
					directory === root ||
					directory.startsWith(`${root}/`),
			)
			.sort((left, right) => right.root.length - left.root.length)[0];

		if (!owner) {
			throw Error(
				`go.modules.boundaries の ${directory} に対応するプロジェクトがありません。`,
			);
		}

		const local = posix.relative(owner.root, directory) || ".";
		perProject.get(owner.project)?.set(local, intent);
	}

	return perProject;
}
