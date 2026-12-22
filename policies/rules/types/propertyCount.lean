import facts.subject

private def violates (f : Shape) : Bool :=
  f.properties > (if f.role == .model then 7 else 5)

theorem propertyCount_iff (f : Shape) : violates f = true ↔
    (f.role = .model ∧ 8 ≤ f.properties) ∨ (f.role ≠ .model ∧ 6 ≤ f.properties) := by
  simp [violates]
  all_goals grind

def propertyCount : Rule :=
  ⟨"types/propertyCount", "引数・戻り値は5項目、モデルは7項目以内にしてください。",
    selectFacts fun
      | .shape f => f.role != .usage && violates f
      | _ => false⟩
