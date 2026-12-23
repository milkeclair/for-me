import type { Finding } from "../../diagnostics/report";
import type { Graph } from "./engines/compiler/graph/inspect";
import { groupedFunctions } from "./rules/exports/groupedFunctions";
import { noCycle } from "./rules/modules/noCycle";
import { typeOnlyContract } from "./rules/modules/typeOnlyContract";
import { hookAlias } from "./rules/naming/hookAlias";
import { inlineProps } from "./rules/react/inlineProps";
import { noContext } from "./rules/react/noContext";
import { duplicateShape } from "./rules/types/duplicateShape";
import { overlappingShape } from "./rules/types/overlappingShape";
import { unusedDependencies } from "./rules/unused/dependencies";
import { exportMembers } from "./rules/unused/exportMembers";
import { unusedExports } from "./rules/unused/exports";
import { unusedFiles } from "./rules/unused/files";

export const checks: Record<string, (graph: Graph) => Finding[]> = {
	"exports/groupedFunctions": groupedFunctions,
	"naming/hookAlias": hookAlias,
	"react/noContext": noContext,
	"react/inlineProps": inlineProps,
	"types/duplicateShape": duplicateShape,
	"types/overlappingShape": overlappingShape,
	"modules/noCycle": noCycle,
	"modules/typeOnlyContract": typeOnlyContract,
	"unused/files": unusedFiles,
	"unused/exports": unusedExports,
	"unused/dependencies": unusedDependencies,
	"unused/exportMembers": exportMembers,
};
