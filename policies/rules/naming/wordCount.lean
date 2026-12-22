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

theorem acronym_boundary (prev curr next : Char) (h : curr.isUpper = true)
    (h' : curr.isLower = false) (k : next.isLower = true) :
    startsWord prev curr next = true := by
  simp [startsWord, h, h', k]

theorem wordCount_reports (identifier : IdentifierInfo) (id : Nat) :
    id ∈ wordCount.run #[⟨id, .identifier identifier⟩] ↔
      4 ≤ countWords identifier.name.toList ' ' := by
  simp [wordCount, selected_iff, wordLimit]
  omega
