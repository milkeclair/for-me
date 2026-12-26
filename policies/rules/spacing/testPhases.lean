import facts.subject

private def missingGap (gap : TestGap) : Bool :=
  gap.confirmed && gap.missing

def testPhases : Rule :=
  ⟨"spacing/testPhases", "テストの準備・実行・結果の利用を空行で区切ってください。",
    selectFacts fun
      | .testGap gap => missingGap gap && gap.after != .testCase && gap.before != gap.after
      | _ => false⟩

def betweenTestCases : Rule :=
  ⟨"spacing/betweenTestCases", "テストケースの間に空行を入れてください。",
    selectFacts fun
      | .testGap gap => missingGap gap && gap.before == .testCase && gap.after == .testCase
      | _ => false⟩

theorem uncertain_gap (gap : TestGap) (uncertain : gap.confirmed = false) :
    missingGap gap = false := by
  simp only [missingGap, uncertain, Bool.false_and]
