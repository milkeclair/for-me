import facts.subject

def testPhases : Rule :=
  ⟨"spacing/testPhases", "テストの準備・実行・検証の境目に空行を入れてください。",
    selectFacts fun
      | .testGap gap => gap.before != gap.after
      | _ => false⟩

theorem same_phase (id : Nat) (phase : TestPhase) :
    testPhases.run #[⟨id, .testGap ⟨phase, phase⟩⟩] = #[] := by
  cases phase <;> rfl
