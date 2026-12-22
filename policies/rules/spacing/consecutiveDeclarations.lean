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
  · rintro ⟨pastFirstGroup, remainder⟩
    have positive := Nat.div_pos (Nat.le_of_lt pastFirstGroup) (by decide)
    have size := Nat.mod_add_div position 5
    rw [remainder, Nat.add_comm] at size

    exact ⟨position / 5, positive, size.symm⟩
  · rintro ⟨blocks, positive, size⟩
    have fullGroup : 5 ≤ 5 * blocks := by
      simpa using Nat.mul_le_mul_left 5 positive

    have remainder : (5 * blocks + 1) % 5 = 1 := by simp

    rw [size]
    exact ⟨Nat.lt_succ_of_le fullGroup, remainder⟩
