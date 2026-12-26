import type { Finding } from "../../../../tooling/diagnostics/report";
import type { Graph } from "../../engines/compiler/graph/inspect";

export const unusedFiles = ({
	modules,
	roots,
	production,
	tests,
}: Omit<Graph, "roots"> & {
	roots: Pick<Graph["roots"], "tests" | "helpers">;
}) => {
	const findings: Finding[] = [];

	for (const file of modules.keys()) {
		const shipped = production.reachable.has(file);
		const support = roots.helpers.has(file) || roots.tests.has(file);
		const tested = tests.reachable.has(file);

		if (support && shipped) {
			findings.push({
				file,
				rule: "unused/files",
				message: "本番コードからテスト用ファイルを参照しています。",
			});
		} else if (!shipped && !(support && tested)) {
			findings.push({
				file,
				rule: "unused/files",
				message: tested
					? "テストからのみ参照されています。"
					: "どの入口からも参照されていません。",
			});
		}
	}

	return findings;
};
