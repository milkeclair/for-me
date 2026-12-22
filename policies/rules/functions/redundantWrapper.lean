import rules.functions.passThrough

private def redundant (edges : Array Forwarding) (f : FunctionInfo) : Bool :=
  f.wrapper && !edges.toList.any (fun e => e.source == f.key && startsChain edges e)

theorem prefer_chain (edges : Array Forwarding) (f : FunctionInfo) (e : Forwarding)
    (member : e ∈ edges) (same : e.source = f.key) (chain : startsChain edges e = true) :
    redundant edges f = false := by
  have hit : edges.toList.any (fun item => item.source == f.key && startsChain edges item) = true :=
    List.any_eq_true.mpr ⟨e, by simpa using member, by simp [same, chain]⟩
  simp [redundant, hit]

def redundantWrapper : Rule :=
  ⟨"functions/redundantWrapper", "引数をそのまま渡すだけの関数を省いてください。",
    fun facts =>
      let edges := transfers facts
      selectFacts (fun
        | .function f => redundant edges f
        | _ => false) facts⟩
