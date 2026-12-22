import facts.subject

private def groupSize := 5

-- 1回の修正で全体を区切れるよう、各グループの先頭（6、11、16件目…）を返す。
private def startsGroup (position : Nat) : Bool :=
  position > groupSize && position % groupSize == 1

def consecutiveDeclarations : Rule :=
  ⟨"spacing/consecutiveDeclarations", s!"連続する宣言は{groupSize}件以内に区切ってください。",
    selectFacts fun
      | .spacing gap => startsGroup gap.declarations
      | _ => false⟩

theorem group_boundaries (position : Nat) :
    startsGroup position = true ↔ ∃ blocks : Nat, 0 < blocks ∧ position = 5 * blocks + 1 := by
  simp [startsGroup, groupSize]
  constructor
  · intro h
    exact ⟨position / 5, by omega, by omega⟩
  · rintro ⟨blocks, positive, size⟩
    omega
