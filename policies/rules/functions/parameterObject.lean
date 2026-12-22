import facts.subject

private def positionalLimit := 2

def parameterObject : Rule :=
  ⟨"functions/parameterObject", s!"{positionalLimit + 1}引数以上にはオブジェクト引数を使ってください。",
    selectFacts fun
      | .function info => info.parameters > positionalLimit
      | _ => false⟩

theorem parameterObject_reports (info : FunctionInfo) (id : Nat) :
    id ∈ parameterObject.run #[⟨id, .function info⟩] ↔ 3 ≤ info.parameters := by
  simp [parameterObject, selected_iff, positionalLimit]
  exact Nat.succ_le_iff.symm
