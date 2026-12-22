import rules.files.lineCount

private def maxHelperLines := 20
private def maxStatements := 3

private def canMerge (helper : Helper) : Bool :=
  helper.consumers == 1 &&
  helper.lines <= maxHelperLines &&
  helper.statements <= maxStatements &&
  helper.merged <= fileLineLimit

def singleConsumer : Rule :=
  ⟨"modules/singleConsumer", "小さな専用ヘルパーは唯一の利用元にまとめてください。",
    selectFacts fun
      | .helper helper => canMerge helper
      | _ => false⟩

theorem merge_respects_line_limit (helper : Helper) (allowed : canMerge helper = true)
    (id : Nat) : lineCount.run #[⟨id, .file ⟨helper.merged⟩⟩] = #[] := by
  simp [canMerge] at allowed
  simp [lineCount, selectFacts, Nat.not_lt.mpr allowed.2]
