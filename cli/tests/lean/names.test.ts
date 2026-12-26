import { expect, test } from "bun:test";
import { rmSync } from "node:fs";
import { project } from "./project";

const timeout = 120_000;

const sample = `structure Record (T : Type) where
  fetchLongFieldName : Nat
  state : T

def sum (getLongInputName : Nat) (q : Nat) : Nat :=
  let data := getLongInputName
  let (temp, rest) := (data, q)
  have readLongLocalName := temp
  readLongLocalName + rest

def choose (input : Option Nat) : Nat :=
  match input with
  | some foo => foo
  | none => 0

def copy {T : Type} (input : T) : T := input

def bounded (x y : Nat) (h : x ≤ y) : Nat := (⟨x,h⟩ : {value : Nat // value ≤ y}).val

theorem identityLaw (n m : Nat) (h : n = m) : n = m := by
  have p : n = m := h

  exact p

def mapped (values : List Nat) := values.map fun r => r+1

def scan (values : List Nat) : Nat := Id.run do
  let mut acc := 0

  for v in values do
    acc := acc + v

  return acc

def shadow (x : Nat) (h : x = x) : Nat :=
  let h := (⟨x,h⟩ : {value : Nat // value = x}).val
  h

def generic := fun (T : Type) (x : T) => x

def nested (x : Nat) : Nat := by
  have h : x = x := rfl
  let h := (⟨x,h⟩ : {value : Nat // value = x}).val

  exact h

inductive Direction where
  | a
  | b

open Direction

def fromDirection (input : Direction) : Nat :=
  match input with
  | a => 1
  | b => 2
`;

test(
	"Leanでは宣言位置だけを検査し、型と証明と定理の引数を区別する",
	() => {
		const { cwd, write, run } = project();

		try {
			write("forme.json", JSON.stringify({ lean: {} }));
			write("Demo.lean", sample);

			const result = run("check", "lean", "--json");
			const { diagnostics } = JSON.parse(result.stdout.toString());

			const actual = diagnostics.map(
				({ file, rule }: { file: string; rule: string }) => [file, rule],
			);
			const expected = [
				["Demo.lean:2:3", "naming/wordCount"],
				["Demo.lean:3:3", "naming/vagueName"],
				["Demo.lean:5:10", "naming/wordCount"],
				["Demo.lean:5:35", "naming/vagueName"],
				["Demo.lean:6:7", "naming/vagueName"],
				["Demo.lean:7:8", "naming/vagueName"],
				["Demo.lean:8:8", "naming/wordCount"],
				["Demo.lean:13:10", "naming/vagueName"],
				["Demo.lean:25:50", "naming/vagueName"],
				["Demo.lean:30:7", "naming/vagueName"],
				["Demo.lean:36:7", "naming/vagueName"],
				["Demo.lean:43:7", "naming/vagueName"],
			];

			expect(actual).toHaveLength(expected.length);
			expect(actual).toEqual(expect.arrayContaining(expected));
		} finally {
			rmSync(cwd, { recursive: true, force: true });
		}
	},
	timeout,
);
