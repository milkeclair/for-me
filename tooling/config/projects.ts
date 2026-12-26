import { type Intent, intents } from "./intent";
import { projectPath } from "./projectPath";

export const projectIntents = (projects: string[], value: unknown) => {
	const perProject = new Map(
		projects.map((project) => [project, new Map<string, Intent>()]),
	);

	for (const [directory, intent] of intents(value)) {
		const { project, local } = projectPath(projects, directory);
		perProject.get(project)?.set(local, intent);
	}

	return perProject;
};
