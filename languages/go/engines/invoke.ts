import { execFileSync } from "node:child_process";
import { delimiter, join } from "node:path";
import { executable } from "../../../tooling/runtime/executable";

const maxBuffer = 134_217_728;

export const invoke = (
	cwd: string,
	request: { input: unknown; args?: string[] },
) => {
	// go/packages は標準ライブラリの言語版を調べるときだけモジュールの自動選択を無効にする。
	const root = execFileSync("go", ["env", "GOROOT"], {
		cwd,
		encoding: "utf8",
	}).trim();
	const path = [join(root, "bin"), process.env.PATH].join(delimiter);

	return execFileSync(executable("analyzer"), request.args ?? [], {
		cwd,
		env: { ...process.env, PATH: path, GOTOOLCHAIN: "local" },
		input: JSON.stringify(request.input),
		encoding: "utf8",
		maxBuffer,
	});
};
