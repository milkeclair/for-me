import facts.subject

private def modelLimit := 7
private def signatureLimit := 5

private def tooManyProperties (shape : Shape) : Bool :=
  match shape.role with
  | .model => shape.properties > modelLimit
  | .input | .output => shape.properties > signatureLimit
  -- 分割代入で集めた使用状況は、新しい型の宣言として数えない。
  | .usage => false

def propertyCount : Rule :=
  ⟨"types/propertyCount", s!"引数・戻り値は{signatureLimit}項目、モデルは{modelLimit}項目以内にしてください。",
    selectFacts fun
      | .shape shape => tooManyProperties shape
      | _ => false⟩

theorem propertyCount_reports (shape : Shape) (id : Nat) :
    id ∈ propertyCount.run #[⟨id, .shape shape⟩] ↔
      (shape.role = .model ∧ 8 ≤ shape.properties) ∨
      (shape.role ∈ [ShapeRole.input, .output] ∧ 6 ≤ shape.properties) := by
  cases role : shape.role <;> simp [role, propertyCount, selected_iff, tooManyProperties,
    modelLimit, signatureLimit] <;> omega
