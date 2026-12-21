import type { Engine } from "../typescript/config/read";

export function targets(names: string[]) {
	const engines = new Set<Engine>();
	const templates = new Set<string>();

	for (const name of names) {
		switch (name) {
			case "github":
				templates.add("github/pr");
				templates.add("github/issue");
				break;
			case "github/pr":
			case "github/issue":
				templates.add(name);
				break;
			case "typescript":
				engines.add("biome");
				engines.add("compiler");
				break;
			case "biome":
			case "typescript/biome":
				engines.add("biome");
				break;
			case "typescript/compiler":
				engines.add("compiler");
				break;
			default:
				throw Error(`不明な対象です: ${name}`);
		}
	}

	return { engines: [...engines], templates: [...templates] };
}
