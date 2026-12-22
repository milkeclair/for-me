import facts.subject
import Std.Data.HashSet

private def eligible (f : FunctionInfo) : Bool :=
  f.signature != "" && f.statements >= 3

theorem eligible_iff (f : FunctionInfo) : eligible f = true ↔
    f.signature ≠ "" ∧ 3 ≤ f.statements := by
  simp [eligible]

private def duplicates (facts : Array Fact) : Array Nat := Id.run do
  let mut seen : Std.HashSet String := {}
  let mut ids := #[]
  for fact in facts do
    let .function f := fact.subject | continue
    if eligible f then
      if seen.contains f.signature then ids := ids.push fact.id
      seen := seen.insert f.signature
  return ids

def duplicateImplementation : Rule :=
  ⟨"functions/duplicateImplementation", "同じ実装の関数をまとめてください。", duplicates⟩
