type Links = Map<string, Map<string, string>>;

export function cycles(links: Links) {
	const complete = new Set<string>();
	const active = new Map<string, number>();
	const stack: string[] = [];
	const paths: string[][] = [];

	function visit(name: string) {
		const position = active.get(name);

		if (position !== undefined) {
			paths.push([...stack.slice(position), name]);

			return;
		}

		if (complete.has(name)) {
			return;
		}

		active.set(name, stack.length);
		stack.push(name);

		for (const target of links.get(name)?.keys() ?? []) {
			visit(target);
		}

		stack.pop();
		active.delete(name);
		complete.add(name);
	}

	for (const name of links.keys()) {
		visit(name);
	}

	return paths.map((path) => {
		const sources = path
			.slice(1)
			.map(
				(target, index) => links.get(path[index])?.get(target) ?? path[index],
			);

		return {
			file: sources[0],
			rule: "modules/noCycle",
			message: `${path.join(" → ")} の循環依存があります。参照元 ${sources.join(", ")}`,
		};
	});
}
