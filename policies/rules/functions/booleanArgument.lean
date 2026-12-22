import facts.subject

private def violates (f : CallInfo) : Bool :=
  f.boolean && f.arguments > 1

theorem booleanArgument_iff (f : CallInfo) : violates f = true ↔
    f.boolean = true ∧ 2 ≤ f.arguments := by
  simp [violates]
  all_goals grind

def booleanArgument : Rule :=
  ⟨"functions/booleanArgument", "複数の引数に真偽値を直接渡さず、意味の分かる名前を付けてください。",
    selectFacts fun
      | .call f => violates f
      | _ => false⟩
