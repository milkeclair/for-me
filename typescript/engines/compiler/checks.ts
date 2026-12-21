import type { Finding } from "../../diagnostic";
import { noCycle } from "../../rules/modules/noCycle";
import { privateImport } from "../../rules/modules/privateImport";
import { typeOnlyContract } from "../../rules/modules/typeOnlyContract";
import { unusedDependencies } from "../../rules/unused/dependencies";
import { exportMembers } from "../../rules/unused/exportMembers";
import { unusedExports } from "../../rules/unused/exports";
import { unusedFiles } from "../../rules/unused/files";
import type { Graph } from "./graph/inspect";

export const checks: Record<string, (graph: Graph) => Finding[]> = {
	"modules/noCycle": noCycle,
	"modules/typeOnlyContract": typeOnlyContract,
	"modules/privateImport": privateImport,
	"unused/files": unusedFiles,
	"unused/exports": unusedExports,
	"unused/dependencies": unusedDependencies,
	"unused/exportMembers": exportMembers,
};
