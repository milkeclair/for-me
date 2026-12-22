import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";

const suffix = process.platform === "win32" ? ".exe" : "";

mkdirSync("dist", { recursive: true });
execFileSync("lake", ["build", "policies"], {
	cwd: "policies",
	stdio: "inherit",
});
copyFileSync(
	`policies/.lake/build/bin/policies${suffix}`,
	`dist/policies${suffix}`,
);
execFileSync(
	"go",
	["build", "-trimpath", "-o", `../../dist/analyzer${suffix}`, "."],
	{ cwd: "languages/go", stdio: "inherit" },
);
