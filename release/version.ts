type Selection = {
	latest: string;
	bump: string;
	custom?: string;
};

function parse(version: string) {
	const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
	const parts = version.split(".").map(Number);

	if (!stable.test(version) || !parts.every(Number.isSafeInteger)) {
		throw Error("バージョンは 1.2.3 のように指定してください。");
	}

	return parts;
}

export function version({ latest, bump, custom = "" }: Selection) {
	const [major, minor, patch] = parse(latest);

	if (bump !== "custom" && custom) {
		throw Error("バージョンの直接指定には custom を選択してください。");
	}

	switch (bump) {
		case "major":
			return `${major + 1}.0.0`;
		case "minor":
			return `${major}.${minor + 1}.0`;
		case "patch":
			return `${major}.${minor}.${patch + 1}`;
		case "custom":
			parse(custom);

			if (Bun.semver.order(custom, latest) <= 0) {
				throw Error(
					`公開済みの ${latest} より大きなバージョンを指定してください。`,
				);
			}

			return custom;
		default:
			throw Error("未対応の更新種別です。");
	}
}

if (import.meta.main) {
	const [latest, bump, custom] = Bun.argv.slice(2);
	console.log(version({ latest, bump, custom }));
}
