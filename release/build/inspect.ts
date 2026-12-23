import { readFileSync, writeFileSync } from "node:fs";

// プロジェクト側の Lean で実行できるよう、配布時だけ単一のスクリプトにまとめる。
const files = [
	"model",
	"proofs",
	"spacing",
	"syntaxChecks",
	"shapes",
	"functions",
	"project",
	"main",
];

const sources = files.map((name) => {
	const file = `languages/lean/analyzer/${name}.lean`;

	return readFileSync(file, "utf8").replace(/^import .+$/gm, "");
});

writeFileSync("dist/inspect.lean", ["import Lean", ...sources].join("\n"));
