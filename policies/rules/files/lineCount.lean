import facts.subject

def fileLineLimit := 200

def lineCount : Rule :=
  ⟨"files/lineCount", s!"ファイルを空行込みで{fileLineLimit}行以内にしてください。",
    selectFacts fun
      | .file size => size.lines > fileLineLimit
      | _ => false⟩

theorem lineCount_reports (lines id : Nat) :
    id ∈ lineCount.run #[⟨id, .file ⟨lines⟩⟩] ↔ 201 ≤ lines := by
  simp only [lineCount, fileLineLimit, Nat.toString_eq_repr, gt_iff_lt, selected_iff,
      List.mem_toArray, List.mem_cons, List.not_mem_nil, or_false, exists_eq_left,
      decide_eq_true_eq, and_true]

  exact Nat.succ_le_iff.symm
