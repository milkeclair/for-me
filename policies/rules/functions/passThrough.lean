import facts.subject

def transfers (facts : Array Fact) :=
  facts.filter fun f => f.kind == "forward" && f.count >= 3

def startsChain (edges : Array Fact) (edge : Fact) : Bool :=
  !edges.toList.any (·.target == edge.source) && edges.toList.any (·.source == edge.target)

theorem chain_iff (edges : Array Fact) (edge : Fact) :
    startsChain edges edge = true ↔
    (∀ e ∈ edges, e.target ≠ edge.source) ∧ ∃ e ∈ edges, e.source = edge.target := by
  simp [startsChain, Array.mem_iff_getElem]
  grind

def passThrough : Rule :=
  ⟨"functions/passThrough", "入力を使わずに複数の関数で転送しています。", fun facts =>
    let edges := transfers facts
    (edges.filter (startsChain edges)).map (·.id)⟩
