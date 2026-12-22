import facts.path

private def hidden (f : Dependency) : Bool := Id.run do
  if f.external then return false
  let src := parts f.source
  let dst := parts f.target
  match boundary f.groups dst with
  | none => return (diverge src dst).2.length > 1
  | some root =>
    let owner := dst.take (root.length + 1)
    return dst != owner && !(owner.isPrefixOf src && boundary f.groups src == some root)

theorem direct_child_public (child : String) :
    (diverge [] [child]).2.length ≤ 1 := by
  simp [diverge]

def privateImport : Rule :=
  ⟨"modules/privateImport", "別モジュールの内部実装への参照です。公開入口を使ってください。",
    selectFacts fun
      | .dependency f => hidden f
      | _ => false⟩
