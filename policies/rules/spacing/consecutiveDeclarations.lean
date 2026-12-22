import facts.subject

private def violates (f : Fact) : Bool :=
  f.count > 5 && f.count % 5 == 1

theorem consecutiveDeclarations_iff (f : Fact) : violates f = true ↔
    5 < f.count ∧ f.count % 5 = 1 := by
  simp [violates]
  all_goals grind

def consecutiveDeclarations : Rule :=
  ⟨"spacing/consecutiveDeclarations", "連続する宣言は5件以内に区切ってください。", selectFacts "spacing" violates⟩
