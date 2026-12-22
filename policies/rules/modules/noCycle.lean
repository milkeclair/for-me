import facts.path

-- 同名の子ディレクトリと、テスト専用の依存が別の循環に混ざるのを防ぐ。
private structure Scope where
  parent : List String
  test : Bool
  deriving BEq

private structure Edge where
  id : Nat
  scope : Scope
  source : String
  target : String

private def siblingEdge (fact : Fact) : Option Edge := do
  let .dependency dependency := fact.subject | none
  guard (!dependency.typeOnly)

  let source := parts dependency.source
  let target := parts dependency.target
  let (sourceSuffix, targetSuffix) := diverge source target
  let parent := source.take (source.length - sourceSuffix.length)

  -- 親子間の参照では片方の残りパスが空になるため、兄弟間の辺を作らない。
  return {
    id := fact.id
    scope := ⟨parent, dependency.test⟩
    source := ← sourceSuffix.head?
    target := ← targetSuffix.head?
  }

private def siblingEdges (facts : Array Fact) :=
  (facts.filterMap siblingEdge).toList.eraseDupsBy fun left right =>
    left.scope == right.scope && left.source == right.source && left.target == right.target

private def step (edges : List Edge) (seen : List String) :=
  let next := edges.filterMap fun edge =>
    if edge.source ∈ seen ∧ edge.target ∉ seen then some edge.target else none

  seen ++ next.eraseDups

private def reachable (edges : List Edge) (seen : List String) : Nat → List String
  | 0 => seen
  | remaining + 1 =>
    let next := step edges seen

    if next.length == seen.length then seen else reachable edges next remaining

private def hasReturnPath (edges : List Edge) (edge : Edge) : Bool :=
  let peers := edges.filter (·.scope == edge.scope)
  -- 最短の戻り道では同じ出発点を2回通らない。
  let maxSteps := (peers.map (·.source)).eraseDups.length

  (reachable peers [edge.target] maxSteps).contains edge.source

private def cycles (facts : Array Fact) : Array Nat :=
  let edges := siblingEdges facts
  let cyclic := edges.filter (hasReturnPath edges)

  (cyclic.map (·.id)).toArray

def noCycle : Rule :=
  ⟨"modules/noCycle", "同階層のモジュール間に循環依存があります。", cycles⟩

private inductive Path (edges : List Edge) (start : String) : String → Prop where
  | root : Path edges start start
  | extend (e : Edge) : e ∈ edges → Path edges start e.source → Path edges start e.target

private theorem step_sound (edges : List Edge) (seen : List String) (start : String)
    (valid : ∀ x ∈ seen, Path edges start x) :
    ∀ x ∈ step edges seen, Path edges start x := by
  intro x hx
  simp [step, List.mem_filterMap] at hx
  rcases hx with h | ⟨e, mem, h⟩
  · exact valid x h
  · rw [← h.2]
    exact .extend e mem (valid _ h.1.1)

private theorem reachable_sound (edges : List Edge) (start : String) (fuel : Nat)
    (seen : List String) (valid : ∀ x ∈ seen, Path edges start x) :
    ∀ x ∈ reachable edges seen fuel, Path edges start x := by
  induction fuel generalizing seen with
  | zero => exact valid
  | succ _ ih =>
    simp only [reachable]
    split
    · exact valid
    · exact ih _ (step_sound edges seen start valid)

private theorem cycle_sound (facts : Array Fact) (id : Nat) (hit : id ∈ noCycle.run facts) :
    ∃ edge ∈ siblingEdges facts, edge.id = id ∧
      Path ((siblingEdges facts).filter (·.scope == edge.scope)) edge.target edge.source := by
  simp [noCycle, cycles] at hit
  obtain ⟨edge, ⟨member, found⟩, same⟩ := hit
  refine ⟨edge, member, same, ?_⟩
  simp [hasReturnPath] at found
  exact reachable_sound _ edge.target _ [edge.target] (by simp; exact .root) edge.source found
