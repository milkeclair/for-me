import facts.subject
import Std.Data.HashSet

private def minStatements := 3

private def comparable (info : FunctionInfo) : Bool :=
  info.signature != "" && info.statements >= minStatements

-- 最初の実装は残すため、既に見た署名の後続だけを報告する。
private def duplicates (facts : Array Fact) : Array Nat := Id.run do
  let mut seen : Std.HashSet String := {}
  let mut ids := #[]

  for fact in facts do
    let .function info := fact.subject | continue
    if !comparable info then continue

    if seen.contains info.signature then
      ids := ids.push fact.id

    seen := seen.insert info.signature

  return ids

def duplicateImplementation : Rule :=
  ⟨"functions/duplicateImplementation", "同じ実装の関数をまとめてください。", duplicates⟩

theorem duplicate_reports_later (info : FunctionInfo) (eligible : comparable info = true)
    (first second : Nat) :
    duplicateImplementation.run #[⟨first, .function info⟩, ⟨second, .function info⟩] =
      #[second] := by
  simp [duplicateImplementation, duplicates, eligible]
