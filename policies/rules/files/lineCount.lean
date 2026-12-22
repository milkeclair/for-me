import facts.subject

def fileLineLimit := 200

def lineCount : Rule :=
  ⟨"files/lineCount", s!"ファイルを空行込みで{fileLineLimit}行以内にしてください。",
    selectFacts fun
      | .file size => size.lines > fileLineLimit
      | _ => false⟩

theorem lineCount_reports (lines id : Nat) :
    id ∈ lineCount.run #[⟨id, .file ⟨lines⟩⟩] ↔ 201 ≤ lines := by
  simp [lineCount, selected_iff, fileLineLimit]
  exact Nat.succ_le_iff.symm
