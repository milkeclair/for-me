import rules.functions.passThrough

private def redundant (edges : Array Forwarding) (info : FunctionInfo) : Bool :=
  info.implementation.wrapper && !edges.toList.any (fun edge => edge.source == info.key && startsChain edges edge)

def redundantWrapper : Rule :=
  ⟨"functions/redundantWrapper", "引数をそのまま渡すだけの関数を省いてください。",
    fun facts =>
      let edges := transfers facts

      selectFacts (fun
        | .function info => redundant edges info
        | _ => false) facts⟩

theorem prefer_chain (edges : Array Forwarding) (info : FunctionInfo) (e : Forwarding)
    (member : e ∈ edges) (same : e.source = info.key) (chain : startsChain edges e = true) :
    redundant edges info = false := by
  have inList : e ∈ edges.toList := Array.mem_toList_iff.mpr member
  have isStart : (e.source == info.key && startsChain edges e) = true := by
    simp only [same, BEq.rfl, chain, Bool.and_self]

  have hit : edges.toList.any
      (fun item => item.source == info.key && startsChain edges item) = true := by
    rw [List.any_eq_true]

    exact ⟨e, inList, isStart⟩

  simp only [redundant, hit, Bool.not_true, Bool.and_false]
