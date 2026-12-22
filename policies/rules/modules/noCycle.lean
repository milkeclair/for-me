import facts.path

private structure Edge where
  id : Nat
  src : String
  dst : String

private def siblings (fact : Fact) : Option Edge := do
  let .dependency f := fact.subject | none
  guard (!f.typeOnly)
  let src := parts f.source
  let (xs, ys) := diverge src (parts f.target)
  let parent := src.take (src.length - xs.length)
  let key := fun child => toString f.test ++ "/" ++ String.intercalate "/" (parent ++ [child])
  return ⟨fact.id, key (← xs.head?), key (← ys.head?)⟩

private def step (edges : List Edge) (seen : List String) :=
  let next := edges.filterMap fun e =>
    if e.src ∈ seen ∧ e.dst ∉ seen then some e.dst else none
  seen ++ next.eraseDups

private def reachable (edges : List Edge) (seen : List String) : Nat → List String
  | 0 => seen
  | n + 1 =>
    let next := step edges seen
    if next.length == seen.length then seen else reachable edges next n

private inductive Path (edges : List Edge) (start : String) : String → Prop where
  | root : Path edges start start
  | extend (e : Edge) : e ∈ edges → Path edges start e.src → Path edges start e.dst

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

private theorem cycle_sound (edges : List Edge) (edge : Edge)
    (fuel : Nat) (hit : edge.src ∈ reachable edges [edge.dst] fuel) :
    Path edges edge.dst edge.src := by
  exact reachable_sound edges edge.dst fuel [edge.dst]
    (by simp; exact .root) edge.src hit

private def cycles (facts : Array Fact) : Array Nat := Id.run do
  let edges := (facts.filterMap siblings).toList.eraseDupsBy
    (fun a b => a.src == b.src && a.dst == b.dst)
  let mut ids := #[]
  for edge in edges do
    let peers := edges.filter (fun e => (parts e.src).dropLast == (parts edge.src).dropLast)
    let size := (peers.map (·.src)).eraseDups.length
    if (reachable peers [edge.dst] size).contains edge.src then ids := ids.push edge.id
  return ids

def noCycle : Rule :=
  ⟨"modules/noCycle", "同階層のモジュール間に循環依存があります。", cycles⟩
