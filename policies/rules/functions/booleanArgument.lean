import facts.subject

def booleanArgument : Rule :=
  ⟨"functions/booleanArgument", "複数の引数に真偽値を直接渡さず、意味の分かる名前を付けてください。",
    selectFacts fun
      | .call call => call.boolean && call.arguments > 1
      | _ => false⟩

theorem booleanArgument_reports (call : CallInfo) (id : Nat) :
    id ∈ booleanArgument.run #[⟨id, .call call⟩] ↔
      call.boolean = true ∧ 2 ≤ call.arguments := by
  simp only [booleanArgument, gt_iff_lt, selected_iff, List.mem_toArray, List.mem_cons,
      List.not_mem_nil, or_false, exists_eq_left, Bool.and_eq_true, decide_eq_true_eq, and_true,
      and_congr_right_iff]
  intro _

  exact Nat.succ_le_iff.symm
