import { expect, test } from "bun:test";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { project } from "./project";

const mixed = ["elements", "more", "loop", "choices"];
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

def color (index : Nat) := toString index

def elements : List Item := [makeButton, makeDialog, {color := color 1}]

def more : Array Item := #[altButton, altDialog].push {color := color 2}

def loop (xs : List Nat) : Array Item := Id.run do
  let mut total := 0
  let mut out := #[makeButton]

  for x in xs do
    total := total + x
    out := out.push makeDialog
    out := out.push {color := color total}

  return out

def select (flag : Bool) : List Item :=
  if flag then [makeButton, {color := color 1}] else [makeDialog]

def choices (index : Nat) : List Item :=
  match index with
  | 0 => [makeButton, makeDialog, {color := color 1}]

  | _ => []

def forwarded (build : Nat → Array Item) : Array Item := build 0

def partialBuild (build : Nat → Array Item) : Array Item :=
  (build 1).push {color := color 2}

def labels : List String := ["red", "blue"]

def fixed : List Item := [makeButton, makeDialog, {color := "fixed"}]
`,
			);

			const result = run("check", "lean", "--json");
			const { diagnostics, coverage } = JSON.parse(result.stdout.toString());
			const names = diagnostics.map(({ rule }: { rule: string }) => rule);

			expect(names).toContain("modules/scatteredUse");
			expect(
				names.filter((rule: string) => rule === "functions/mixedAggregation"),
			).toHaveLength(mixed.length);
			expect(coverage[0].excluded).toBeGreaterThan(0);
			expect(coverage[0].unknown).toEqual([
				expect.objectContaining({
					location: expect.stringMatching(/^Demo.lean:/),
				}),
			]);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);
