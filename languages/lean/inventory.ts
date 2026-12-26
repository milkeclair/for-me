import type { Inventory } from "../../tooling/policies/inventory";
import type { SourceUnit } from "../../tooling/policies/surface";
import type { FileReport } from "./analyze";

export function inventory(files: FileReport[], units: SourceUnit[]): Inventory {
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
		roots: units.filter((unit) => unit.root).map((unit) => unit.path),
		edges,
		slots: files.flatMap((file) => file.output.slots),
		aggregates: files.flatMap((file) => file.output.aggregates),
	};
}
