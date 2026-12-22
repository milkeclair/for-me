import facts.subject

private def violates (f : Fact) : Bool :=
  f.unused >= 3 && f.unused < f.count

theorem excessiveInput_iff (f : Fact) : violates f = true ↔
    3 ≤ f.unused ∧ 0 < f.count - f.unused := by
  simp [violates]
  all_goals grind

def excessiveInput : Rule :=
  ⟨"functions/excessiveInput", "入力を使用する項目に絞ってください。", selectFacts "shape" violates⟩
