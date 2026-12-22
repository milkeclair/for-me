import facts.subject

structure Forwarding extends Transfer where
  id : Nat

def transfers (facts : Array Fact) : Array Forwarding :=
  facts.filterMap fun fact => do
    let .forward edge := fact.subject | none
    guard (edge.properties >= 3)
    return ⟨edge, fact.id⟩

def startsChain (edges : Array Forwarding) (edge : Forwarding) : Bool :=
  !edges.toList.any (·.target == edge.source) && edges.toList.any (·.source == edge.target)

theorem chain_iff (edges : Array Forwarding) (edge : Forwarding) :
    startsChain edges edge = true ↔
    (∀ e ∈ edges, e.target ≠ edge.source) ∧ ∃ e ∈ edges, e.source = edge.target := by
  simp [startsChain, Array.mem_iff_getElem]
  grind

def passThrough : Rule :=
  ⟨"functions/passThrough", "入力を使わずに複数の関数で転送しています。", fun facts =>
    let edges := transfers facts
    (edges.filter (startsChain edges)).map (·.id)⟩
