import facts.subject

private def violates (f : FunctionInfo) : Bool :=
  f.parameters > 2

theorem parameterObject_iff (f : FunctionInfo) : violates f = true ↔
    3 ≤ f.parameters := by
  simp [violates]
  all_goals grind

def parameterObject : Rule :=
  ⟨"functions/parameterObject", "3引数以上にはオブジェクト引数を使ってください。",
    selectFacts fun
      | .function f => violates f
      | _ => false⟩
