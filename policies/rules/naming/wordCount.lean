import facts.subject

private def startsWord (previous current next : Char) : Bool :=
  if current.isLower then !(previous.isLower || previous.isUpper)
  else current.isUpper && (!previous.isUpper || next.isLower)

private def countWords : List Char → Char → Nat
  | [], _ => 0
  | c :: rest, prev =>
    let start := startsWord prev c (rest.headD ' ')
    (if start then 1 else 0) + countWords rest c

theorem acronym_boundary (prev curr next : Char) (h : curr.isUpper = true)
    (h' : curr.isLower = false) (k : next.isLower = true) :
    startsWord prev curr next = true := by
  simp [startsWord, h, h', k]

theorem word_limit (s : String) :
    decide (countWords s.toList ' ' > 3) = true ↔ 4 ≤ countWords s.toList ' ' := by
  simp
  all_goals omega

def wordCount : Rule :=
  ⟨"naming/wordCount", "識別子は3単語以内にしてください。",
    selectFacts fun
      | .identifier f => countWords f.name.toList ' ' > 3
      | _ => false⟩
