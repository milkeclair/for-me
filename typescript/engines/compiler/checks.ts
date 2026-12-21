import type { Finding } from "../../diagnostic";
import { groupedFunctions } from "../../rules/exports/groupedFunctions";
import { excessiveInput } from "../../rules/functions/excessiveInput";
import { passThrough } from "../../rules/functions/passThrough";
import { redundantWrapper } from "../../rules/functions/redundantWrapper";
import { noCycle } from "../../rules/modules/noCycle";
import { privateImport } from "../../rules/modules/privateImport";
import { singleConsumer } from "../../rules/modules/singleConsumer";
import { typeOnlyContract } from "../../rules/modules/typeOnlyContract";
import { hookAlias } from "../../rules/naming/hookAlias";
import { inlineProps } from "../../rules/react/inlineProps";
import { noContext } from "../../rules/react/noContext";
import { duplicateShape } from "../../rules/types/duplicateShape";
import { overlappingShape } from "../../rules/types/overlappingShape";
import { propertyCount } from "../../rules/types/propertyCount";
import { unusedDependencies } from "../../rules/unused/dependencies";
import { exportMembers } from "../../rules/unused/exportMembers";
import { unusedExports } from "../../rules/unused/exports";
import { unusedFiles } from "../../rules/unused/files";
import type { Graph } from "./graph/inspect";

export const checks: Record<string, (graph: Graph) => Finding[]> = {
	"exports/groupedFunctions": groupedFunctions,
	"modules/singleConsumer": singleConsumer,
	"functions/redundantWrapper": redundantWrapper,
	"functions/passThrough": passThrough,
	"naming/hookAlias": hookAlias,
	"react/noContext": noContext,
	"react/inlineProps": inlineProps,
	"functions/excessiveInput": excessiveInput,
	"types/duplicateShape": duplicateShape,
	"types/overlappingShape": overlappingShape,
	"types/propertyCount": propertyCount,
	"modules/noCycle": noCycle,
	"modules/typeOnlyContract": typeOnlyContract,
	"modules/privateImport": privateImport,
	"unused/files": unusedFiles,
	"unused/exports": unusedExports,
	"unused/dependencies": unusedDependencies,
	"unused/exportMembers": exportMembers,
};
