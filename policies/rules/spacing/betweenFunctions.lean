import facts.subject

private def violates (f : Fact) : Bool :=
  f.adjacent

theorem betweenFunctions_iff (f : Fact) : violates f = true ↔
    f.adjacent = true := by
  simp [violates]
  all_goals grind

def betweenFunctions : Rule :=
  ⟨"spacing/betweenFunctions", "関数の間に空行を入れてください。", selectFacts "spacing" violates⟩
