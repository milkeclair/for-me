import type { Finding } from "../../tooling/diagnostics/report";
import type { ReviewReport } from "../../tooling/policies/evaluate";
import { evaluate } from "../../tooling/policies/evaluate";
import type { Review } from "../../tooling/policies/surface";
import type { FileReport } from "./analyze";
import { graph } from "./graph";
import { leanRules } from "./rules";

interface Settings extends Omit<Review, "surface"> {
	published: Set<string>;
	record: (items: ReviewReport) => void;
}

export const inspect = (files: FileReport[], settings: Settings): Finding[] => {
	const { facts, surface } = graph(files, settings);
	const { groups, intents, record } = settings;
	const common = evaluate(facts, {
		outputs: [],
		record,
		review: { groups, intents, surface, separations: settings.separations },
	});
	const specific = files.flatMap((report) =>
		report.output.findings.map(({ file, rule, line }) => {
			const message = leanRules.get(rule);

			if (!message) {
				throw Error(`未知の Lean 規約です: ${rule}`);
			}

			return { file, rule, message, insert: line };
		}),
	);

	return [...common, ...specific];
};
