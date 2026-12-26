import source.model
open Lean Meta

namespace Inspect

def fields (typeName : Name) : MetaM (Array Name) := do
  let env ← getEnv

  if !isStructure env typeName then return #[]

  let names := getStructureFieldsFlattened env typeName (includeSubobjectFields := false)
  let mut result := #[]

  for name in names do
    let some parent := findField? env typeName name | continue
    let some projection := getProjFnForField? env parent name | continue
    let info ← getConstInfo projection

    unless ← isProp info.type do
      result := result.push projection

  return result.toList.eraseDups.toArray

def shape (type : Expr) (modules : NameSet) : MetaM (Array Name) := do
  let some name := type.getAppFn.constName? | return #[]
  let env ← getEnv
  let some index := env.getModuleIdxFor? name | return #[]
  if !modules.contains env.header.moduleNames[index.toNat]! then return #[]

  fields name

structure Shape where
  role : String
  count : Nat
  unused : Nat := 0

def emitShape (pos : Position) (value : Shape) : Scan Unit := do
  if value.count == 0 then return

  fact pos <| json% {"kind":"shape","role":$(value.role),"properties":$(value.count),"unused":$(value.unused)}

-- 引数全体を受け渡す場合は、射影だけから不要な項目を推測できない。
private partial def projections (value : Expr) (arg : Expr) : Option NameSet := do
  if value == arg then none

  if value.isApp && value.appArg! == arg then
    let name ← value.getAppFn.constName?

    return (∅ : NameSet).insert name

  match value with
  | .app fn input => return (← projections fn arg).merge (← projections input arg)
  | .letE _ _ rhs body _ => return (← projections rhs arg).merge (← projections body arg)
  | .lam _ _ body _ | .mdata _ body => projections body arg
  | _ => return {}

def unusedFields (body : Expr) (input : Expr × Array Name) : Nat := Id.run do
  let (arg, names) := input
  let some used := projections body arg | return 0
  if used.toList.any (!names.contains ·) then return 0

  return names.size - used.size

end Inspect
