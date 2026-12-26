import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { manifest } from "../../engines/compiler/graph/manifest";

const usesTool = (name: string, commands: Set<string>) => {
	const { bin } = manifest(join("node_modules", name, "package.json"));

	if (typeof bin === "string") {
		return commands.has(name.split("/").at(-1) ?? name);
	}

	return Object.keys(bin ?? {}).some((command) => commands.has(command));
};

const biomeConfig = () => {
	const file = ["biome.json", "biome.jsonc"].find((file) => existsSync(file));

	return file ? readFileSync(file, "utf8") : "";
};

export const unusedDependencies = ({
	production,
	tests,
	project: { types },
}: Pick<Graph, "production" | "tests" | "project">) => {
	const pkg = manifest();
	const names = Object.keys(pkg.dependencies);
	const commands = new Set(
		Object.values(pkg.scripts ?? {})
			.join(" ")
			.split(/[\s;&|]+/),
	);
	// forme check 自身が導入先から読み込むツールも使用中とする。
	const used = [
		"@biomejs/biome",
		"typescript",
		"@milkeclair/forme",
		...production.packages,
		...tests.packages,
	];
	const config = biomeConfig();

	const unused = (name: string) => {
		if (used.some((path) => path === name || path.startsWith(`${name}/`))) {
			return false;
		}

		if (name.startsWith("@types/")) {
			const target = name.slice("@types/".length);

			return (
				!types.includes(target) &&
				!used.some((path) => path === target || path.startsWith(`${target}/`))
			);
		}

		return !config.includes(`"${name}/`) && !usesTool(name, commands);
	};

	return names.filter(unused).map((name) => ({
		file: "package.json",
		rule: "unused/dependencies",
		message: `${name} の利用が見つかりません。`,
	}));
};
