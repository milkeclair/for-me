import facts.subject

private def positionalLimit := 2

def parameterObject : Rule :=
  ⟨"functions/parameterObject", s!"{positionalLimit + 1}引数以上にはオブジェクト引数を使ってください。",
    selectFacts fun
      | .function info => !info.hasFixedParameters && info.parameters > positionalLimit
      | _ => false⟩

theorem parameterObject_reports (info : FunctionInfo) (id : Nat) :
    id ∈ parameterObject.run #[⟨id, .function info⟩] ↔
      info.hasFixedParameters = false ∧ 3 ≤ info.parameters := by
  simp only [parameterObject, positionalLimit, Nat.reduceAdd, Nat.toString_eq_repr, gt_iff_lt,
      selected_iff, List.mem_toArray, List.mem_cons, List.not_mem_nil, or_false, exists_eq_left,
      Bool.and_eq_true, Bool.not_eq_eq_eq_not, Bool.not_true, decide_eq_true_eq, and_true,
      and_congr_right_iff]
  intro _

  exact Nat.succ_le_iff.symm
