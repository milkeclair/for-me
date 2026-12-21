import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { merge } from "./merge";

const tools = ["@biomejs/biome", "@milkeclair/forme"];
const locks = [
	["bun.lock", "bun"],
	["bun.lockb", "bun"],
	["pnpm-lock.yaml", "pnpm"],
	["yarn.lock", "yarn"],
	["package-lock.json", "npm"],
];

function manager() {
	const matches = new Set(
		locks.filter(([file]) => existsSync(file)).map(([, tool]) => tool),
	);

	if (matches.size > 1) {
		throw Error(
			"異なるパッケージマネージャーのロックファイルが混在しています。",
		);
	}

	return [...matches][0] ?? "npm";
}

function dependencies() {
	if (!existsSync("package.json")) {
		return [];
	}

	const manifest = JSON.parse(readFileSync("package.json", "utf8"));

	return Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
}

export function install(shouldUpdate: boolean) {
	const installed = dependencies();

	if (shouldUpdate && !tools.every((name) => installed.includes(name))) {
		return;
	}

	const { file, content } = merge();
	const packages = tools.filter(
		(tool) => shouldUpdate || !installed.includes(tool),
	);

	if (packages.length) {
		const tool = manager();
		const command = tool === "npm" ? ["install", "--prefix", "."] : ["add"];
		const specs = packages.map((name) => `${name}@latest`);

		execFileSync(tool, [...command, "-D", ...specs], { stdio: "inherit" });
	}

	if (content) {
		writeFileSync(file, content);
	}

	console.log(content ? "設定" : "保持", file);
}
