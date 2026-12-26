import source.model

open Lean Meta

namespace Inspect

-- 型を省いた have でも、値の束縛と命題の証明を区別する。
def proofNames (info : ConstantInfo) : MetaM NameSet := do
  let some body := info.value? (allowOpaque := true) | return {}
  let names ← IO.mkRef (∅ : NameSet)
  let seen ← IO.mkRef (∅ : FVarIdSet)
  Meta.forEachExpr body fun _ => do
    for binder in ← getLCtx do
      if (← seen.get).contains binder.fvarId then continue

      seen.modify (·.insert binder.fvarId)

      if ← isProp binder.type then
        names.modify (·.insert binder.userName.eraseMacroScopes)

  return ← names.get

private partial def depth (node : Syntax) : Nat :=
  let inner := node.getArgs.foldl (fun total child => max total (depth child)) 0
  if node.isOfKind ``Parser.Term.app then inner + 1 else inner

private def needsType (node : Syntax) (names : NameSet) : Bool := Id.run do
  let some decl := node.find? (·.isOfKind ``Parser.Term.letIdDecl) | return false
  let name := if decl[0][0].isIdent then decl[0][0].getId else `this
  let annotation := decl[2]

  return names.contains name && (annotation.getNumArgs == 0 ||
    annotation[0][1].isOfKind ``Parser.Term.hole)

private def hasOnly (node : Syntax) : Bool :=
  node.getArgs.any fun part =>
    part.getArgs.any (fun token => token.isAtom && token.getAtomVal == "only")

def checkProof (node : Syntax) (names : NameSet) : Scan Unit := do
  let kind := node.getKind

  if kind == ``Parser.Tactic.exact && depth node[1] > 1 then
    report (← startOf node) "proofs/explicitConclusion"

  if node[0].isAtom && node[0].getAtomVal == "have" && needsType node names then
    report (← startOf node) "proofs/explicitIntermediateType"

  if [``Parser.Tactic.simp, ``Parser.Tactic.simpAll, ``Parser.Tactic.simpa].contains kind then
    let params := if kind == ``Parser.Tactic.simpa then node[3] else node

    if !hasOnly params then
      report (← startOf node) "proofs/explicitSimp"

end Inspect
