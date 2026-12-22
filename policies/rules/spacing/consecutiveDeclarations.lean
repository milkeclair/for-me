import facts.subject

private def violates (f : Spacing) : Bool :=
  f.declarations > 5 && f.declarations % 5 == 1

theorem consecutiveDeclarations_iff (f : Spacing) : violates f = true ↔
    5 < f.declarations ∧ f.declarations % 5 = 1 := by
  simp [violates]
  all_goals grind

def consecutiveDeclarations : Rule :=
  ⟨"spacing/consecutiveDeclarations", "連続する宣言は5件以内に区切ってください。",
    selectFacts fun
      | .spacing f => violates f
      | _ => false⟩
