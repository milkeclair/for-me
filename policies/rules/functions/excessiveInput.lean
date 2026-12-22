import facts.subject

private def violates (f : Shape) : Bool :=
  f.unused >= 3 && f.unused < f.properties

theorem excessiveInput_iff (f : Shape) : violates f = true ↔
    3 ≤ f.unused ∧ 0 < f.properties - f.unused := by
  simp [violates]
  all_goals grind

def excessiveInput : Rule :=
  ⟨"functions/excessiveInput", "入力を使用する項目に絞ってください。",
    selectFacts fun
      | .shape f => violates f
      | _ => false⟩
