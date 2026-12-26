import { posix } from "node:path";

export const projectPath = (projects: string[], directory: string) => {
	if (projects.length === 1) {
		return { project: projects[0], local: directory };
	}

	// 入れ子のプロジェクトでは最も深いルートが所有する。
	const roots = projects.map((project) => ({
		project,
		root: posix.normalize(project.replaceAll("\\", "/")).replace(/\/$/, ""),
	}));
	const owner = roots
		.filter(
			({ root }) =>
				root === "." || directory === root || directory.startsWith(`${root}/`),
		)
		.sort((left, right) => right.root.length - left.root.length)[0];

	if (!owner) {
		throw Error(`modules の ${directory} に対応するプロジェクトがありません。`);
	}

	return {
		project: owner.project,
		local: posix.relative(owner.root, directory) || ".",
	};
};
