export const leanRules = new Map([
	["proofs/explicitConclusion", "exact 内の関数適用は1段までにしてください。"],
	[
		"proofs/explicitIntermediateType",
		"have で示す中間命題を明示してください。",
	],
	["proofs/explicitSimp", "only で簡約に使う補題を明示してください。"],
	["spacing/beforeReturn", "return・exact の前に空行を入れてください。"],
	["spacing/aroundControl", "分岐・ループの前後に空行を入れてください。"],
	["spacing/betweenCases", "独立したケースの間に空行を入れてください。"],
	["spacing/excessiveBlankLines", "連続した空行を1行にしてください。"],
]);
