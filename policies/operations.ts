import { posix } from "node:path";
import type { Intent } from "../config/intent";
import type { Surface } from "./surface";

export interface Review {
	surface: Surface;
	groups: string[];
	intents: Map<string, Intent>;
}

function directory(location: string) {
	return posix.dirname(location.replaceAll("\\", "/").replace(/:\d+:\d+$/, ""));
}

function commonRoot(locations: string[]) {
	const folders = locations.map(directory);
	const first = folders[0].split("/");
	const split = first.findIndex((part, index) =>
		folders.some((folder) => folder.split("/")[index] !== part),
	);
	const root = (split < 0 ? first : first.slice(0, split)).join("/") || ".";

	return folders.includes(root) ? undefined : root;
}

function dispatchScopes(selectors: string[][]) {
	const scopes = new Map<string, Set<string>>();

	for (const locations of selectors) {
		const root = commonRoot(locations);

		if (!root) {
			continue;
		}

		const exposed = scopes.get(root) ?? new Set<string>();

		for (const location of locations) {
			exposed.add(location);
		}

		scopes.set(root, exposed);
	}

	return [...scopes].sort(([left], [right]) => right.length - left.length);
}

export function operations(review: Review) {
	const scopes = dispatchScopes(review.surface.selectors);

	const groups = review.groups.map((group) =>
		posix.normalize(group.replaceAll("\\", "/")),
	);
	const subjects = [];

	for (const fn of review.surface.functions) {
		const target = directory(fn.location);
		const intent = review.intents.get(target);
		const sources = fn.users.map(directory);
		const selections = scopes
			.filter(([root]) => root === "." || target.startsWith(`${root}/`))
			.map(([root, locations]) => ({
				root,
				exposed: locations.has(fn.location),
			}));

		subjects.push({
			kind: "operation",
			target,
			sources,
			selections,
			entry: fn.entry,
			groups,
			allowed: intent?.api?.includes(fn.name) ?? true,
			hasReason: !!intent,
		});
	}

	return subjects;
}
