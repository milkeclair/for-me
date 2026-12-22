import facts.subject

private def violates (f : Spacing) : Bool :=
  f.adjacent

theorem betweenFunctions_iff (f : Spacing) : violates f = true ↔
    f.adjacent = true := by
  simp [violates]
  all_goals grind

def betweenFunctions : Rule :=
  ⟨"spacing/betweenFunctions", "関数の間に空行を入れてください。",
    selectFacts fun
      | .spacing f => violates f
      | _ => false⟩
