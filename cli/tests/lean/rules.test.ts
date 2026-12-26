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

def explicit {α : Type} [Inhabited α] (a b : Nat) (_h : a ≤ b) : α → Nat := fun _ => a+b

def nested (p : Nat) : Nat → Nat → Nat := fun x y => p+x+y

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
  have n := a
  exact rfl

theorem branches (n : Nat) : n = n := by
  cases n with
  | zero => rfl
  | succ k => rfl

def count (n : Nat) : Nat := Id.run do
  let next := n+1
  if n == 0 then return next
  let a := next + n
  let b := a + n
  let c := b + n
  let d := c + n
  let e := d + n
  let value := e + n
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

def run (c : Config) := c.first + c.second + c.third

def forward (c : Config) := run c

def outer (c : Config) := forward c

def doOne (a : Nat) : Nat := Id.run do
  let b := a+1
  let c := b+b

  return c

def doTwo (x : Nat) : Nat := Id.run do
  let y := x+1
  let z := y+y

  return z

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
