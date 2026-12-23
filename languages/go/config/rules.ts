import { catalog } from "../../../tooling/policies/catalog";

export const goRules = [
	...catalog.go,
	"deprecated/api",
	"comments/noSuppression",
	"functions/returnCount",
	"types/redundantAlias",
	"types/duplicateShape",
	"functions/nesting",
	"dependencies/tidy",
];
