import { reasons } from "../../tooling/diagnostics/reasons";

const resolveName = (name: string) => {
	if (reasons.has(name)) {
		return name;
	}

	const matches = [...reasons.keys()].filter((rule) =>
		rule.endsWith(`/${name}`),
	);

	if (matches.length === 0) {
		throw Error(`採用理由が登録されていない規約です: ${name}`);
	}

	if (matches.length > 1) {
		throw Error(`規約名を絞ってください: ${matches.join("、")}`);
	}

	return matches[0];
};

export const why = (args: string[]) => {
	if (args.length !== 1 || !args[0].trim()) {
		throw Error("使い方: forme why <規約名>  例: forme why naming/wordCount");
	}

	const rule = resolveName(args[0]);

	console.log(`${rule}\n  ${reasons.get(rule)}`);
};
