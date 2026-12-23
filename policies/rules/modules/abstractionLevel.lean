import facts.path

open Lean

inductive Basis where
  | localUse | entry | group | selected | declared | missing | internalUse | restricted
  deriving ToJson, DecidableEq

private def crosses (source target : List String) : Bool :=
  let (fromPath, toPath) := diverge source target
  !fromPath.isEmpty && !toPath.isEmpty

private def leavesOwner (target source : List String) (scope : Selection) : Bool :=
  let parent := parts scope.root
  let owner := target.take (parent.length + 1)
  !owner.isPrefixOf source

-- 呼び出し回数や利用元の数で、内部関数を独立した操作に昇格させない。
private def automatic (op : Operation) (caller : String) : Basis := Id.run do
  let source := parts caller
  let target := parts op.target
  if target.isPrefixOf source then return .localUse

  if !op.allowed then return .restricted

  -- 登録先のうち、利用元が外側にある最も近い境界を使う。
  if let some scope := op.selections.find? (leavesOwner target source) then
    return if scope.exposed then .selected else .internalUse

  if !crosses source target then return .localUse
  if op.entry then return .entry

  if let some root := boundary op.groups target then
    if target.length == root.length + 1 then return .group

  return .missing

private def explain (basis : Basis) (hasReason : Bool) : Basis :=
  match basis with
  | .missing => if hasReason then .declared else .missing
  | other => other

private def classify (op : Operation) (caller : String) :=
  explain (automatic op caller) op.hasReason

def Basis.isError : Basis → Bool
  | .internalUse | .restricted | .missing => true
  | _ => false

def operationBases (op : Operation) := op.sources.map (classify op)

def abstractionLevel : Rule :=
  ⟨"modules/abstractionLevel", "モジュールの境界を確認してください。",
   selectFacts fun
    | .operation op => (operationBases op).any Basis.isError
    | _ => false⟩

def decisions (facts : Array Fact) : Json :=
  Json.arr <| facts.filterMap fun fact => do
    let .operation op := fact.subject | none
    return Json.mkObj [("id", toJson fact.id), ("bases", toJson (operationBases op))]

theorem reason_preserves_violation (basis : Basis) (hasReason : Bool)
    (violation : basis ∈ [Basis.internalUse, .restricted]) :
    explain basis hasReason = basis := by
  simp at violation
  rcases violation with rfl | rfl <;> rfl

theorem reason_only_fills_missing (basis : Basis) (changed : explain basis true ≠ basis) :
    basis = .missing := by
  cases basis <;> simp [explain] at changed
  rfl
