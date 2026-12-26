import type {
	Calls,
	Inventory,
	SourceUnit,
} from "../../tooling/policies/inventory";
import type { FileReport } from "./analyze";

const calls = (files: FileReport[]): Calls => {
	const bindings = files.flatMap((file) => file.bindings);
	const positions = new Map(bindings.map((item) => [item.key, item.location]));
	const result: Calls = { nodes: [], links: [] };

	for (const { location, name, visible, refs } of bindings) {
		if (refs.callable) {
			result.nodes.push({ name, location, visible, receiver: "" });
		}

		const references = [
			...Array.from(new Set(refs.calls)).map((key) => ({ key, direct: true })),
			...Array.from(new Set(refs.values)).map((key) => ({
				key,
				direct: false,
			})),
		];

		for (const { key, direct } of references) {
			const target = positions.get(key);

			if (target) {
				result.links.push({ owner: location, target, direct, use: location });
			}
		}
	}

	return result;
};

export const inventory = (
	files: FileReport[],
	units: SourceUnit[],
): Inventory => {
	const edges: Inventory["edges"] = [];

	for (const unit of units) {
		const targets = new Set(
			unit.links.map((link) => link.target.replace(/:\d+:\d+$/, "")),
		);

		for (const target of targets) {
			if (target !== unit.path) {
				edges.push({ source: unit.path, target, runtime: true });
			}
		}
	}

	for (const file of files) {
		for (const target of file.imports) {
			edges.push({ source: file.path, target, runtime: false });
		}
	}

	return {
		files: files.map((file) => file.path),
		scope: {
			calls: calls(files),
			roots: units.filter((unit) => unit.root).map((unit) => unit.path),
			tests: [],
		},
		edges,
		slots: files.flatMap((file) => file.output.slots),
		aggregates: files.flatMap((file) => file.output.aggregates),
	};
};
