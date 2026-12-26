import { expect, test } from "bun:test";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { project } from "./project";

const timeout = 120_000;

test(
	"Lean の構造体の値、リストの生成元、配列への追加を照合する",
	() => {
		const { cwd, write, run } = project();

		try {
			write("forme.json", JSON.stringify({ lean: {} }));

			for (const theme of ["Light", "Dark"]) {
				mkdirSync(join(cwd, "Demo", theme));

				for (const name of ["Button", "Dialog"]) {
					write(
						`Demo/${theme}/${name}.lean`,
						`def ${theme}.${name} := "${theme}"\n`,
					);
				}
			}

			write("Demo/Item.lean", "structure Item where\n  color : String\n");

			for (const name of ["Button", "Dialog"]) {
				write(
					`Demo/${name}.lean`,
					`import Demo.Item
import Demo.Light.${name}
import Demo.Dark.${name}

def make${name} : Item := { color := Light.${name} }

def alt${name} : Item := { color := Dark.${name} }
`,
				);
			}

			write(
				"Demo.lean",
				`import Demo.Button
import Demo.Dialog

def color (n : Nat) := toString n

def elements : List Item := [makeButton, makeDialog, {color := color 1}]

def more : Array Item := #[altButton, altDialog].push {color := color 2}

def fixed : List Item := [makeButton, makeDialog, {color := "fixed"}]
`,
			);
			const result = run("check", "lean", "--json");
			const { diagnostics } = JSON.parse(result.stdout.toString());
			const names = diagnostics.map(({ rule }: { rule: string }) => rule);
			expect(names).toContain("modules/scatteredUse");
			expect(
				names.filter((rule: string) => rule === "functions/mixedAggregation"),
			).toHaveLength(2);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);
