import facts.subject
import Std.Data.HashSet

private def minStatements := 3

private def comparable (info : Implementation) : Bool :=
  info.signature != "" && info.statements >= minStatements

-- 最初の実装は残すため、既に見た署名の後続だけを報告する。
private def duplicates (facts : Array Fact) : Array Nat := Id.run do
  let mut seen : Std.HashSet String := {}
  let mut ids := #[]

  for fact in facts do
    let .function info := fact.subject | continue
    if !comparable info.implementation then continue

    if seen.contains info.implementation.signature then
      ids := ids.push fact.id

    seen := seen.insert info.implementation.signature

  return ids

def duplicateImplementation : Rule :=
  ⟨"functions/duplicateImplementation", "同じ実装の関数をまとめてください。", duplicates⟩

theorem duplicate_reports_later (info : FunctionInfo) (eligible : comparable info.implementation = true)
    (first second : Nat) :
    duplicateImplementation.run #[⟨first, .function info⟩, ⟨second, .function info⟩] =
      #[second] := by
  simp only [duplicateImplementation, duplicates, Bool.not_eq_eq_eq_not, Bool.not_true,
      Std.HashSet.contains_iff_mem, List.forIn_toArray, List.forIn_cons, eligible,
      Bool.true_eq_false, ↓reduceIte, Std.HashSet.not_mem_empty, List.forIn_nil, pure_bind,
      Std.HashSet.mem_insert, BEq.rfl, or_false, List.push_toArray, List.nil_append,
      bind_pure_comp, map_pure, Id.run_pure]
