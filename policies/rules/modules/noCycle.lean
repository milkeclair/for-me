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

  let source := parts dependency.path.source
  let target := parts dependency.path.target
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
  | extend (edge : Edge) : edge ∈ edges → Path edges start edge.source → Path edges start edge.target

private theorem step_sound (edges : List Edge) (seen : List String) (start : String)
    (valid : ∀ x ∈ seen, Path edges start x) :
    ∀ x ∈ step edges seen, Path edges start x := by
  intro node reached
  simp only [step, List.mem_append, List.mem_eraseDups, List.mem_filterMap,
      Option.ite_none_right_eq_some, Option.some.injEq] at reached

  rcases reached with known | ⟨edge, member, ⟨sourceSeen, _⟩, target⟩
  · exact valid node known

  · have toSource : Path edges start edge.source := valid edge.source sourceSeen
    rw [← target]

    exact Path.extend edge member toSource

private theorem reachable_sound (edges : List Edge) (start : String) (fuel : Nat)
    (seen : List String) (valid : ∀ x ∈ seen, Path edges start x) :
    ∀ x ∈ reachable edges seen fuel, Path edges start x := by
  induction fuel generalizing seen with
  | zero => exact valid

  | succ _ ih =>
    simp only [reachable]
    split
    · exact valid

    · have nextValid : ∀ node ∈ step edges seen, Path edges start node := step_sound edges seen start valid
      apply ih

      exact nextValid

private theorem cycle_sound (facts : Array Fact) (id : Nat) (hit : id ∈ noCycle.run facts) :
    ∃ edge ∈ siblingEdges facts, edge.id = id ∧
      Path ((siblingEdges facts).filter (·.scope == edge.scope)) edge.target edge.source := by
  simp only [noCycle, cycles, List.mem_toArray, List.mem_map, List.mem_filter] at hit
  obtain ⟨edge, ⟨member, found⟩, same⟩ := hit

  let peers := (siblingEdges facts).filter (·.scope == edge.scope)
  have initial : ∀ node ∈ [edge.target], Path peers edge.target node := by
    simp only [List.mem_cons, List.not_mem_nil, or_false, forall_eq]

    exact Path.root

  simp only [hasReturnPath, List.contains_eq_mem, decide_eq_true_eq] at found
  have returnPath : Path peers edge.target edge.source :=
    reachable_sound peers edge.target _ [edge.target] initial edge.source found

  exact ⟨edge, member, same, returnPath⟩

-- 公開範囲を広げても循環検査の辺は消えない。
private theorem visibility_preserves_edge (dependency : Dependency)
    (visibility : Visibility) (id : Nat) :
    siblingEdge ⟨id, .dependency {dependency with visibility}⟩ =
      siblingEdge ⟨id, .dependency dependency⟩ := by
  rfl
