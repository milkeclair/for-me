import facts.subject
import Std.Data.HashSet

private def eligible (f : Fact) : Bool :=
  f.kind == "function" && f.signature != "" && f.statements >= 3

theorem eligible_iff (f : Fact) : eligible f = true ↔
    f.kind = "function" ∧ f.signature ≠ "" ∧ 3 ≤ f.statements := by
  simp [eligible, and_assoc]

private def duplicates (facts : Array Fact) : Array Nat := Id.run do
  let mut seen : Std.HashSet String := {}
  let mut ids := #[]
  for f in facts do
    if eligible f then
      if seen.contains f.signature then ids := ids.push f.id
      seen := seen.insert f.signature
  return ids

def duplicateImplementation : Rule :=
  ⟨"functions/duplicateImplementation", "同じ実装の関数をまとめてください。", duplicates⟩
