import type { Finding } from "../../../tooling/diagnostics/report";
import type { Graph } from "../engines/compiler/graph/inspect";
import { groupedFunctions } from "./exports/groupedFunctions";
import { typeOnlyContract } from "./modules/typeOnlyContract";
import { hookAlias } from "./naming/hookAlias";
import { inlineProps } from "./react/inlineProps";
import { noContext } from "./react/noContext";
import { duplicateShape } from "./types/duplicateShape";
import { overlappingShape } from "./types/overlappingShape";
import { unusedDependencies } from "./unused/dependencies";
import { exportMembers } from "./unused/exportMembers";
import { unusedExports } from "./unused/exports";
import { unusedFiles } from "./unused/files";

export const checks: Record<string, (graph: Graph) => Finding[]> = {
	"exports/groupedFunctions": groupedFunctions,
	"naming/hookAlias": hookAlias,
	"react/noContext": noContext,
	"react/inlineProps": inlineProps,
	"types/duplicateShape": duplicateShape,
	"types/overlappingShape": overlappingShape,
	"modules/typeOnlyContract": typeOnlyContract,
	"unused/files": unusedFiles,
	"unused/exports": unusedExports,
	"unused/dependencies": unusedDependencies,
	"unused/exportMembers": exportMembers,
};
