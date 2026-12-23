import facts.subject

def betweenFunctions : Rule :=
  ⟨"spacing/betweenFunctions", "関数の間に空行を入れてください。",
    selectFacts fun
      | .spacing gap => gap.adjacent
      | _ => false⟩

theorem betweenFunctions_reports (facts : Array Fact) (id : Nat) :
    id ∈ betweenFunctions.run facts ↔
      ∃ count, (⟨id, .spacing ⟨count, true⟩⟩ : Fact) ∈ facts := by
  rw [betweenFunctions, selected_iff]
  constructor
  · rintro ⟨⟨_, subject⟩, member, hit, rfl⟩
    cases subject <;> simp only [Bool.false_eq_true] at hit
    rename_i gap

    refine ⟨gap.declarations, ?_⟩
    rw [← hit]

    exact member

  · rintro ⟨count, member⟩

    exact ⟨_, member, rfl, rfl⟩
