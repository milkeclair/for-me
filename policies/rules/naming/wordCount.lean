import facts.subject

private def wordLimit := 3

-- HTTPServer の S は直前も大文字だが、次が小文字なので別の単語が始まる。
private def startsWord (previous current next : Char) : Bool :=
  if current.isLower then !(previous.isLower || previous.isUpper)
  else current.isUpper && (!previous.isUpper || next.isLower)

private def countWords : List Char → Char → Nat
  | [], _ => 0
  | current :: rest, previous =>
    let start := startsWord previous current (rest.headD ' ')

    (if start then 1 else 0) + countWords rest current

def wordCount : Rule :=
  ⟨"naming/wordCount", s!"識別子は{wordLimit}単語以内にしてください。",
    selectFacts fun
      | .identifier identifier => countWords identifier.name.toList ' ' > wordLimit
      | _ => false⟩

theorem acronym_boundary (previous current next : Char)
    (upper : current.isUpper = true) (notLower : current.isLower = false)
    (nextLower : next.isLower = true) :
    startsWord previous current next = true := by
  simp [startsWord, upper, notLower, nextLower]

theorem wordCount_reports (identifier : IdentifierInfo) (id : Nat) :
    id ∈ wordCount.run #[⟨id, .identifier identifier⟩] ↔
      4 ≤ countWords identifier.name.toList ' ' := by
  simp [wordCount, selected_iff, wordLimit]
  exact Nat.succ_le_iff.symm
