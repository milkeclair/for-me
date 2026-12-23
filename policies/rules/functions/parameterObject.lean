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
  simp [parameterObject, selected_iff, positionalLimit]
  intro _
  exact Nat.succ_le_iff.symm
