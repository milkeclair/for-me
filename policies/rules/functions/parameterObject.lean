import facts.subject

private def violates (f : Fact) : Bool :=
  f.count > 2

theorem parameterObject_iff (f : Fact) : violates f = true ↔
    3 ≤ f.count := by
  simp [violates]
  all_goals grind

def parameterObject : Rule :=
  ⟨"functions/parameterObject", "3引数以上にはオブジェクト引数を使ってください。", selectFacts "function" violates⟩
