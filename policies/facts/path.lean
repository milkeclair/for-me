import facts.subject

def parts (path : String) := (path.splitOn "/").filter (fun s => s != "" && s != ".")

def diverge : List String → List String → List String × List String
  | a :: xs, b :: ys => if a == b then diverge xs ys else (a :: xs, b :: ys)
  | xs, ys => (xs, ys)

theorem same_parent (dir : String) (xs ys : List String) :
    diverge (dir :: xs) (dir :: ys) = diverge xs ys := by
  simp [diverge]

def boundary (groups : List String) (dir : List String) :=
  ((groups.map parts).filter (·.isPrefixOf dir)).foldl (fun best g =>
    if best.isNone || (best.getD []).length < g.length then some g else best) none
