import facts.subject

private def minUnused := 3

def excessiveInput : Rule :=
  ⟨"functions/excessiveInput", "入力を使用する項目に絞ってください。",
    selectFacts fun
      | .shape shape => shape.unused >= minUnused && shape.unused < shape.properties
      | _ => false⟩

-- 全項目が未使用なら、入力を絞るより引数自体を削除する余地がある。
theorem excessiveInput_reports (shape : Shape) (id : Nat) :
    id ∈ excessiveInput.run #[⟨id, .shape shape⟩] ↔
      3 ≤ shape.unused ∧ 0 < shape.properties - shape.unused := by
  simp [excessiveInput, selected_iff, minUnused]
  intro _
  exact Nat.sub_pos_iff_lt.symm
