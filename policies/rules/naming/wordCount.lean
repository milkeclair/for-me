import facts.subject

private def wordLimit := 3

-- HTTPServer の S は直前も大文字だが、次が小文字なので別の単語が始まる。
private def startsWord (current : Char) (neighbors : Char × Char) : Bool :=
  let (previous, next) := neighbors
  if current.isLower then !(previous.isLower || previous.isUpper)
  else current.isUpper && (!previous.isUpper || next.isLower)

private def countWords : List Char → Char → Nat
  | [], _ => 0
  | current :: rest, previous =>
    let start := startsWord current (previous, rest.headD ' ')

    (if start then 1 else 0) + countWords rest current

def wordCount : Rule :=
  ⟨"naming/wordCount", s!"識別子は{wordLimit}単語以内にしてください。",
    selectFacts fun
      | .identifier identifier => countWords identifier.name.toList ' ' > wordLimit
      | _ => false⟩

theorem acronym_boundary (previous current next : Char)
    (upper : current.isUpper = true) (notLower : current.isLower = false)
    (nextLower : next.isLower = true) :
    startsWord current (previous, next) = true := by
  simp only [startsWord, notLower, Bool.false_eq_true, ↓reduceIte, upper, nextLower, Bool.or_true,
      Bool.and_self]

theorem wordCount_reports (identifier : IdentifierInfo) (id : Nat) :
    id ∈ wordCount.run #[⟨id, .identifier identifier⟩] ↔
      4 ≤ countWords identifier.name.toList ' ' := by
  simp only [wordCount, wordLimit, Nat.toString_eq_repr, ↓Char.isValue, gt_iff_lt, selected_iff,
      List.mem_toArray, List.mem_cons, List.not_mem_nil, or_false, exists_eq_left,
      decide_eq_true_eq, and_true]

  exact Nat.succ_le_iff.symm
