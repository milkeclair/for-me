import type { SourceUnit } from "../../tooling/policies/inventory";
import type { Fact } from "../../tooling/policies/subject";
import type { Operation } from "../../tooling/policies/surface";
import type { FileReport } from "./analyze";
import { inventory } from "./inventory";

interface Options {
	groups: string[];
	published: Set<string>;
}

const collect = (files: FileReport[], published: Set<string>) => {
	const symbols = new Map<string, Operation>();

	for (const file of files) {
		for (const { key, name, location } of file.bindings) {
			symbols.set(key, {
				location,
				name,
				entry: published.has(file.path),
				users: [],
			});
		}
	}

	return symbols;
};

const helper = (
	file: Pick<FileReport, "bindings" | "lines" | "path">,
	options: { files: FileReport[]; groups: string[] },
): Fact[] => {
	const [first] = file.bindings;

	if (file.bindings.length !== 1 || !first.visible) {
		return [];
	}

	const consumers = options.files.filter((source) =>
		source.imports.includes(file.path),
	);
	const [owner] = consumers;

	if (!owner) {
		return [];
	}

	return [
		{
			file: first.location,
			subject: {
				kind: "helper",
				lines: file.lines,
				statements: first.statements,
				consumers: consumers.length,
				merged: file.lines + owner.lines,
				scope: {
					file: file.path,
					consumer: owner.path,
					groups: options.groups,
				},
			},
		},
	];
};

const links = (
	file: Pick<FileReport, "bindings">,
	symbols: Map<string, Operation>,
) => {
	const references: SourceUnit["links"] = [];

	for (const item of file.bindings) {
		for (const key of item.refs.targets) {
			const target = symbols.get(key);

			if (!target || target.location === item.location) {
				continue;
			}

			target.users.push(item.location);
			references.push({
				owner: item.location,
				use: item.location,
				target: target.location,
				flow: "",
			});
		}
	}

	return references;
};

const choices = (files: FileReport[], symbols: Map<string, Operation>) => {
	const groups: string[][] = [];

	for (const item of files.flatMap((file) => file.bindings)) {
		const selected = item.selections.map((key) => symbols.get(key)?.location);

		if (selected.length > 1 && selected.every((name) => name !== undefined)) {
			groups.push(selected);
		}
	}

	return groups;
};

export const graph = (files: FileReport[], { groups, published }: Options) => {
	const facts: Fact[] = [];
	const symbols = collect(files, published);
	const functions: Operation[] = [];
	const units: SourceUnit[] = [];
	const imported = new Set(files.flatMap((file) => file.imports));

	for (const file of files) {
		const root = !imported.has(file.path) || published.has(file.path);
		const exposed = file.bindings.filter((item) => item.visible);
		const exports = exposed.map(({ name, location }) => ({ name, location }));
		units.push({
			path: file.path,
			root,
			body: true,
			exports,
			links: links(file, symbols),
		});
		facts.push(
			{ file: file.path, subject: { kind: "file", lines: file.lines } },
			...file.output.facts,
		);

		functions.push(...exposed.flatMap(({ key }) => symbols.get(key) ?? []));

		if (!root && file.helper) {
			facts.push(...helper(file, { files, groups }));
		}

		for (const target of file.imports) {
			const visibility = { entry: published.has(target), declared: false };
			facts.push({
				file: file.path,
				subject: {
					kind: "fileImport",
					source: file.path,
					target,
					visibility,
					groups,
					test: false,
					typeOnly: false,
				},
			});
		}
	}

	return {
		facts,
		surface: {
			inventory: inventory(files, units),
			inactive: [],
			files: units,
			functions,
			selectors: choices(files, symbols),
		},
	};
};
