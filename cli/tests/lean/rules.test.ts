import { expect, test } from "bun:test";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { project } from "./project";

const timeout = 120_000;

test(
	"共通規約は明示的な値だけを数え、証明と戻り値の関数は区別する",
	() => {
		const { cwd, run, write } = project();

		try {
			write("forme.json", JSON.stringify({ lean: {} }));
			write(
				"Demo.lean",
				`structure Point where
  x : Nat
  y : Nat
  valid : x ≤ y

structure Box extends Point where
  width : Nat
  height : Nat
  color : Nat
  size : Nat
  weight : Nat
  depth : Nat

def width (box : Box) := box.width

def combine (first second third : Nat) := first + second + third

def explicit {α : Type} [Inhabited α] (left right : Nat) (_h : left ≤ right) : α → Nat := fun _ => left+right

def nested (base : Nat) : Nat → Nat → Nat := fun x y => base+x+y

theorem sequenceLaw (a b c : Nat) : a+b+c = a+b+c := by rfl
`,
			);

			const result = run("check", "lean", "--json");
			const { diagnostics } = JSON.parse(result.stdout.toString());
			const rules = diagnostics
				.map((item: { rule: string }) => item.rule)
				.sort();

			expect(result.exitCode).toBe(1);
			expect(rules).toEqual([
				"functions/excessiveInput",
				"functions/parameterObject",
				"types/propertyCount",
				"types/propertyCount",
			]);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);

test(
	"証明の診断を維持し、空行だけを冪等に修正する",
	() => {
		const { cwd, run, write } = project();
		const source = `theorem chained (a : Nat) : a ≤ a := by
  have lower := Nat.le_refl a
  have upper : _ := Nat.le_refl a
  exact Nat.le_trans (Nat.le_trans lower upper) lower


theorem addZero (a : Nat) : a + 0 = a := by
  simp
theorem localValue (a : Nat) : a = a := by
  have localCopy := a
  exact rfl

theorem branches (n : Nat) : n = n := by
  cases n with
  | zero => rfl
  | succ k => rfl

def count (input : Nat) : Nat := Id.run do
  let next := input+1
  if input == 0 then return next
  let first := next + input
  let second := first + input
  let third := second + input
  let fourth := third + input
  let fifth := fourth + input
  let value := fifth + input
  return value
`.replaceAll("\n", "\r\n");

		try {
			write("forme.json", JSON.stringify({ lean: {} }));
			write("Demo.lean", source);
			const file = join(cwd, "Demo.lean");
			const inspect = () =>
				JSON.parse(run("check", "--json", "--write").stdout.toString())
					.diagnostics;

			const issues = inspect();
			const fixed = readFileSync(file, "utf8");

			expect(issues.map((item: { rule: string }) => item.rule).sort()).toEqual([
				"proofs/explicitConclusion",
				"proofs/explicitIntermediateType",
				"proofs/explicitIntermediateType",
				"proofs/explicitSimp",
			]);
			expect(fixed.replaceAll(/(\r\n)+/g, "\r\n")).toBe(
				source.replaceAll(/(\r\n)+/g, "\r\n"),
			);
			expect(fixed).toContain("\r\n\r\n  exact");
			expect(fixed).toContain("\r\n\r\n  | succ");
			expect(fixed).toContain("\r\n\r\n  if");
			expect(fixed).toContain("\r\n\r\n  let value");
			expect(fixed).not.toContain("\r\n\r\n\r\n");
			expect(inspect()).toEqual(issues);
			expect(readFileSync(file, "utf8")).toBe(fixed);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);

test(
	"中継と重複を実装から判定し、コメントと文字列を自動修正しない",
	() => {
		const { cwd, write, run } = project();
		const source = `structure Config where
  first : Nat
  second : Nat
  third : Nat

def run (config : Config) := config.first + config.second + config.third

def forward (config : Config) := run config

def outer (config : Config) := forward config

def doOne (initial : Nat) : Nat := Id.run do
  let next := initial+1
  let total := next+next

  return total

def doTwo (initial : Nat) : Nat := Id.run do
  let next := initial+1
  let total := next+next

  return total

theorem untyped : True := by
  have := True.intro

  exact this

theorem annotated : True := by
  have : True := True.intro

  exact this

theorem ok (n : Nat) : n + 0 = n := by
  simp only [Nat.add_zero]

/- keep


this comment -/
def text := "a


b"
`;
		try {
			write("forme.json", JSON.stringify({ lean: {} }));
			write("Demo.lean", source);

			const result = run("check", "lean", "--write", "--json");
			const { diagnostics } = JSON.parse(result.stdout.toString());

			expect(
				diagnostics.map((issue: { rule: string }) => issue.rule).sort(),
			).toEqual([
				"functions/duplicateImplementation",
				"functions/passThrough",
				"functions/redundantWrapper",
				"proofs/explicitIntermediateType",
			]);
			expect(readFileSync(join(cwd, "Demo.lean"), "utf8")).toBe(source);
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);
