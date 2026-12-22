import facts.subject

private def vague := ["data", "state", "obj", "tmp", "temp", "foo", "bar", "baz", "val", "res", "arr", "str"]

private def violates (f : IdentifierInfo) : Bool :=
  vague.contains f.name || (f.single && f.name.length == 1 && f.name != "x" && f.name != "y")

theorem vagueName_iff (f : IdentifierInfo) : violates f = true ↔
    f.name ∈ vague ∨ (f.single = true ∧ f.name.length = 1 ∧ f.name ≠ "x" ∧ f.name ≠ "y") := by
  simp [violates]
  all_goals grind

def vagueName : Rule :=
  ⟨"naming/vagueName", "役割を表す具体的な名前を付けてください。",
    selectFacts fun
      | .identifier f => violates f
      | _ => false⟩
