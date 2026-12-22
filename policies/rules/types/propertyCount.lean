import facts.subject

private def violates (f : Fact) : Bool :=
  f.count > (if f.role == "model" then 7 else 5)

theorem propertyCount_iff (f : Fact) : violates f = true ↔
    (f.role = "model" ∧ 8 ≤ f.count) ∨ (f.role ≠ "model" ∧ 6 ≤ f.count) := by
  simp [violates]
  all_goals grind

def propertyCount : Rule :=
  ⟨"types/propertyCount", "引数・戻り値は5項目、モデルは7項目以内にしてください。", selectFacts "shape" fun f => f.role != "usage" && violates f⟩
