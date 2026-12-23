import facts.subject

-- 生成物を経由する循環は手書き側にも影響するため、依存辺は残す。
def inScope (generated : Bool) (subject : Subject) : Bool :=
  match subject with
  | .dependency _ => true
  | _ => !generated

theorem authored_in_scope (subject : Subject) : inScope false subject = true := by
  cases subject <;> rfl

theorem generated_keeps_edges (subject : Subject) :
    inScope true subject = true ↔ ∃ edge, subject = .dependency edge := by
  cases subject <;> simp [inScope]
