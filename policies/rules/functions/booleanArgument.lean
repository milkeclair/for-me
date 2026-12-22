import facts.subject

private def violates (f : Fact) : Bool :=
  f.boolean && f.count > 1

theorem booleanArgument_iff (f : Fact) : violates f = true ↔
    f.boolean = true ∧ 2 ≤ f.count := by
  simp [violates]
  all_goals grind

def booleanArgument : Rule :=
  ⟨"functions/booleanArgument", "複数の引数に真偽値を直接渡さず、意味の分かる名前を付けてください。", selectFacts "call" violates⟩
