import { posix } from "node:path";
import type { Surface } from "./surface";

function measured(
	rule: string,
	sample: { unit: string; total: number; unknown?: string[] },
) {
	const { unit, total, unknown = [] } = sample;

	return {
		rule,
		unit,
		total,
		checked: total - unknown.length,
		unknown: unknown.map((location) => ({
			location,
			reason: "返却までの生成経路を確定できません。",
		})),
	};
}

// 件数は各解析器が共通判定に渡した入力の単位で示す。
export function coverage({
	inventory,
	files,
}: Pick<Surface, "inventory" | "files">) {
	if (!inventory) {
		return [];
	}

	const { aggregates, slots } = inventory;
	const directories = new Set(
		inventory.files.map((file) => posix.dirname(file)),
	);
	const sample = { unit: "directory", total: directories.size };
	const unknown = aggregates
		.filter((item) => !item.closed)
		.map((item) => item.location);
	const links = files.reduce((total, file) => total + file.links.length, 0);

	return [
		measured("functions/mixedAggregation", {
			unit: "return",
			total: aggregates.length,
			unknown,
		}),
		measured("modules/directoryWidth", sample),
		measured("modules/repeatedPrefix", sample),
		measured("modules/mixedOwnership", sample),
		measured("modules/scatteredUse", {
			unit: "resolvedSlot",
			total: slots.length,
		}),
		measured("modules/exposedImplementation", {
			unit: "resolvedLink",
			total: links,
		}),
	];
}
