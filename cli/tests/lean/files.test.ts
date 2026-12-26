import { expect, test } from "bun:test";
import { rmSync } from "node:fs";
import { project } from "./project";

const timeout = 120_000;
const rule = "files/mixedResponsibilities";

test(
	"Leanの直接呼び出しと部分適用を区別する",
	() => {
		const { cwd, write, run } = project();

		try {
			write("forme.json", JSON.stringify({ lean: {} }));

			for (const name of ["Full", "Part"]) {
				write(
					`Demo/${name}.lean`,
					`namespace ${name}
private def decode (x : Nat) := x + 1
private def encode (x : Nat) := x + 2
def read (x y : Nat) := decode (x + y)
def save (x : Nat) := encode x
end ${name}
`,
				);
			}

			write(
				"Demo.lean",
				`import Demo.Full
import Demo.Part

private def first (x : Nat) := x + 1
private def second (x : Nat) := x + 2
def left (x : Nat) := first x
def right (x : Nat) := second x
def localSteps := [left, right]

def load (x : Nat) := Full.read x x
def store (x : Nat) := Full.save x
def deferred (x : Nat) := Part.read x
def persist (x : Nat) := Part.save x
`,
			);

			const result = run("check", "lean", "--json");
			const { diagnostics, coverage } = JSON.parse(result.stdout.toString());
			const matches = ({ rule: name }: { rule: string }) => name === rule;
			const report = coverage.find(matches);

			expect(diagnostics.filter(matches)).toEqual([
				expect.objectContaining({ file: "Demo/Full.lean" }),
			]);
			expect(report.unknown).toEqual([
				expect.objectContaining({ location: "Demo/Part.lean" }),
			]);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);
