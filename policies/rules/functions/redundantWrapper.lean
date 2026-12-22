import rules.functions.passThrough

private def redundant (edges : Array Fact) (f : Fact) : Bool :=
  f.wrapper && !edges.toList.any (fun e => e.source == f.key && startsChain edges e)

theorem prefer_chain (edges : Array Fact) (f e : Fact) (member : e ∈ edges)
    (same : e.source = f.key) (chain : startsChain edges e = true) :
    redundant edges f = false := by
  have hit : edges.toList.any (fun item => item.source == f.key && startsChain edges item) = true :=
    List.any_eq_true.mpr ⟨e, by simpa using member, by simp [same, chain]⟩
  simp [redundant, hit]

def redundantWrapper : Rule :=
  ⟨"functions/redundantWrapper", "引数をそのまま渡すだけの関数を省いてください。",
    fun facts => selectFacts "function" (redundant (transfers facts)) facts⟩
