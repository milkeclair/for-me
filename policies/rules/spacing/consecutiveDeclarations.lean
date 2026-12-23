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
  simp only [startsGroup, groupSize, gt_iff_lt, Bool.and_eq_true, decide_eq_true_eq, beq_iff_eq]

  constructor
  · rintro ⟨pastFirstGroup, remainder⟩
    have positive : 0 < position / 5 := Nat.div_pos (Nat.le_of_lt pastFirstGroup) (by decide)
    have size : position % 5 + 5 * (position / 5) = position := Nat.mod_add_div position 5
    rw [remainder, Nat.add_comm] at size

    exact ⟨position / 5, positive, size.symm⟩

  · rintro ⟨blocks, positive, size⟩
    have fullGroup : 5 ≤ 5 * blocks := by
      simpa only [Nat.succ_eq_add_one, Nat.zero_add, Nat.mul_one] using Nat.mul_le_mul_left 5 positive

    have remainder : (5 * blocks + 1) % 5 = 1 := by simp only [Nat.mul_add_mod_self_left, Nat.one_mod]

    rw [size]

    exact ⟨Nat.lt_succ_of_le fullGroup, remainder⟩
