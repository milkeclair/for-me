import rules.organization.graph

namespace Organization

private def mixed (path : GenerationPath) : Bool :=
  path.reason.isNone && path.constructed > 0 && path.sources.eraseDups.length >= 2 &&
    path.types.eraseDups.length == 1

-- 分岐をまたいで生成元を足すと、同時に実行されない処理を混在と誤認する。
private def witness (item : Aggregation) : Option GenerationPath :=
  if item.excluded.isSome then none else item.paths.find? mixed

private def outcome (item : Aggregation) : Lean.Json := Id.run do
  let file := item.location

  if let some reason := item.excluded then
    return json% {"location":$file,"status":"excluded","reason":$reason}

  if (witness item).isSome then return json% {"location":$file,"status":"violation"}

  if let some reason := item.paths.findSome? (·.reason) then
    return json% {"location":$file,"status":"unknown","reason":$reason}

  if item.paths.isEmpty then
    return json% {"location":$file,"status":"unknown","reason":"返却経路がありません。"}

  return json% {"location":$file,"status":"valid"}

def outcomes (inventory : Option Inventory) :=
  (inventory.map fun input => input.aggregates.map outcome).getD #[]

def mixedAggregation : Policy :=
  ⟨"functions/mixedAggregation", "集約処理に個別の要素の生成が混在しています。",
    fun ctx => ctx.input.aggregates.filterMap fun item => do
      let path ← witness item
      let count := path.sources.eraseDups.length

      return ⟨item.location, s!"{count}つの関数の結果を集約しながら、{path.constructed}件の要素を直接計算しています。",
        json% {"producers":$(path.sources.eraseDups),"constructed":$(path.constructed)}⟩⟩

theorem incomplete_skipped (path : GenerationPath) (unknown : path.reason.isSome) :
    mixed path = false := by
  have absent : path.reason.isNone = false := by
    cases h : path.reason with
    | none => simp only [h, Option.isSome_none, Bool.false_eq_true] at unknown

    | some => rfl

  simp only [mixed, absent, Bool.false_and]

end Organization
