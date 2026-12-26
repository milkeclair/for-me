import type { Statement } from "typescript/ast";
import type { Fact } from "../../../../../../tooling/policies/subject";
import { location } from "../../references/location";

type Phase = "arrange" | "act" | "consume" | "testCase";

export interface Marker {
	phase: Phase;
	reason: string;
	confirmed: boolean;
}

export const boundary = (
	current: Statement,
	context: { previous?: Statement; before: Phase; marker: Marker },
): Fact => {
	const { previous, before, marker } = context;
	const source = current.getSourceFile();
	const gap = previous
		? source.text.slice(previous.end, current.getStart())
		: "";
	const safe = /^[ \t]*(?:\r?\n[ \t]*)+$/.test(gap);
	const missing = safe && !/\n[ \t]*\r?\n/.test(gap);

	const confirmed = marker.confirmed && safe;
	const reason =
		safe || !previous
			? marker.reason
			: "同一行またはコメントを含むため位置を確定できません。";
	const line = source.getLineAndCharacterOfPosition(current.getStart()).line;

	return {
		file: location(current),
		insert: missing && confirmed ? line + 1 : undefined,
		subject: {
			kind: "testGap",
			before,
			after: marker.phase,
			reason,
			confirmed,
			missing,
		},
	};
};
