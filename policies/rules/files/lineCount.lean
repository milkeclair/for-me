import facts.subject

private def violates (f : FileSize) : Bool :=
  f.lines > 200

theorem lineCount_iff (f : FileSize) : violates f = true ↔
    201 ≤ f.lines := by
  simp [violates]
  all_goals grind

def lineCount : Rule :=
  ⟨"files/lineCount", "ファイルを空行込みで200行以内にしてください。",
    selectFacts fun
      | .file f => violates f
      | _ => false⟩
