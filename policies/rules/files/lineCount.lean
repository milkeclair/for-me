import facts.subject

private def violates (f : Fact) : Bool :=
  f.count > 200

theorem lineCount_iff (f : Fact) : violates f = true ↔
    201 ≤ f.count := by
  simp [violates]
  all_goals grind

def lineCount : Rule :=
  ⟨"files/lineCount", "ファイルを空行込みで200行以内にしてください。", selectFacts "file" violates⟩
