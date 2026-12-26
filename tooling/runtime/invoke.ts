import { execFileSync } from "node:child_process";
import { closeSync, openSync, unlinkSync } from "node:fs";
import { executable } from "./executable";
import { temporary } from "./temporary";

const maxBuffer = 67_108_864;

export const invoke = (input: string) => {
	const binary = executable("policies");
	const args = ["--explain"];

	if (process.platform !== "darwin") {
		return execFileSync(binary, args, { input, encoding: "utf8", maxBuffer });
	}

	// macOS では大きな入力を同期パイプで渡すと送受信が互いに待つ場合がある。
	return temporary({ file: "review.json", content: input }, (path) => {
		const fd = openSync(path, "r");

		try {
			unlinkSync(path);

			return execFileSync(binary, args, {
				stdio: [fd, "pipe", "pipe"],
				encoding: "utf8",
				maxBuffer,
			});
		} finally {
			closeSync(fd);
		}
	});
};
