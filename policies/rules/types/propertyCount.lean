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
  simp only [propertyCount, Nat.toString_eq_repr, selected_iff, List.mem_toArray, List.mem_cons,
      List.not_mem_nil, or_false, exists_eq_left, and_true]

  cases role : shape.role with
  | model =>
    simp only [tooManyProperties, role, modelLimit, gt_iff_lt, decide_eq_true_eq, true_and,
        reduceCtorEq, or_self, false_and, or_false]

    exact Nat.succ_le_iff.symm

  | input | output =>
    simp only [tooManyProperties, role, signatureLimit, gt_iff_lt, decide_eq_true_eq, reduceCtorEq,
        false_and, or_false, true_and, false_or, or_true]

    exact Nat.succ_le_iff.symm

  | usage =>
    simp only [tooManyProperties, role, Bool.false_eq_true, reduceCtorEq, false_and, or_self]
