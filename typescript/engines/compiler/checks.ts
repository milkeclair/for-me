import type { Finding } from "../../diagnostic";
import { unusedDependencies } from "../../rules/unused/dependencies";
import { exportMembers } from "../../rules/unused/exportMembers";
import { unusedExports } from "../../rules/unused/exports";
import { unusedFiles } from "../../rules/unused/files";
import type { Graph } from "./graph/inspect";

export const checks: Record<string, (graph: Graph) => Finding[]> = {
	"unused/files": unusedFiles,
	"unused/exports": unusedExports,
	"unused/dependencies": unusedDependencies,
	"unused/exportMembers": exportMembers,
};
