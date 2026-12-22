import facts.subject

private def violates (f : Fact) : Bool :=
  f.count <= 20 && f.statements <= 3 && f.consumers == 1 && f.merged <= 200

theorem singleConsumer_iff (f : Fact) : violates f = true ↔
    f.consumers = 1 ∧ f.count ≤ 20 ∧ f.merged ≤ 200 ∧ f.statements ≤ 3 := by
  simp [violates]
  all_goals grind

def singleConsumer : Rule :=
  ⟨"modules/singleConsumer", "小さな専用ヘルパーは唯一の利用元にまとめてください。", selectFacts "helper" violates⟩
