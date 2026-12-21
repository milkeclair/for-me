import type { ObjectLiteralExpression } from "typescript/ast";
import type { Checker, Type } from "typescript/sync";
import { generated } from "../../engines/compiler/graph/generated";
import type { Graph } from "../../engines/compiler/graph/inspect";
import { location } from "../../engines/compiler/references/location";
import { objects } from "../../engines/compiler/references/objects";

function required(contract: Type | undefined, key: string) {
	const field = contract?.getProperty(key);

	return field?.declarations.some(
		(item) =>
			String(item.path).includes("/node_modules/") ||
			/\.d\.[cm]?ts$/.test(String(item.path)),
	);
}

function methods(checker: Checker, node: ObjectLiteralExpression) {
	const contract = checker.getContextualType(node);
	const fields = checker.getTypeAtLocation(node).getProperties();

	return fields
		.filter(
			(field) =>
				!required(contract, field.name) &&
				checker.getTypeOfSymbol(field).getCallSignatures().length,
		)
		.map((field) => field.name);
}

function consumers(graph: Pick<Graph, "production" | "modules">) {
	const all = new Map<string, Map<string, Set<string>>>();

	for (const file of graph.production.reachable) {
		for (const { target, names } of graph.modules.get(file)?.edges ?? []) {
			const users = all.get(target) ?? new Map<string, Set<string>>();
			users.set(file, new Set([...(users.get(file) ?? []), ...names]));
			all.set(target, users);
		}
	}

	return all;
}

function separate({
	names,
	key,
	users,
}: {
	names: string[];
	key: string;
	users: Set<string>[];
}) {
	const fields = names.map((name) => `${key}.${name}`);
	const sets = users.map((used) => fields.filter((field) => used.has(field)));
	const active = new Set(sets.flat());

	return (
		active.size > 1 &&
		sets.filter((set) => set.length > 0).length > 1 &&
		sets.some((set) => set.length > 0 && set.length < active.size)
	);
}

export function groupedFunctions(
	graph: Pick<Graph, "modules" | "production" | "roots">,
) {
	const imports = consumers(graph);

	return [...graph.modules].flatMap(([file, { index }]) => {
		const users = [...(imports.get(file)?.values() ?? [])];

		if (
			users.length < 2 ||
			generated(file) ||
			graph.roots.published.has(file)
		) {
			return [];
		}

		return objects(index).flatMap(({ node, key }) => {
			const names = methods(index.checker, node);

			if (!separate({ names, key, users })) {
				return [];
			}

			return [
				{
					file: location(node),
					rule: "exports/groupedFunctions",
					message: `別々に利用される関数をまとめて公開しています。 ${names.join(", ")}`,
				},
			];
		});
	});
}
