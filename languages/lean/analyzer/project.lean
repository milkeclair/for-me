import functions
import syntaxChecks

open Lean Meta

namespace Inspect

structure Link where
  name : String
  key : String
  location : String
  visible : Bool
  targets : Array String
  selections : Array String
  statements : Nat
  deriving ToJson

structure FileReport where
  path : String
  lines : Nat
  imports : Array String
  bindings : Array Link
  facts : Array Json
  helper : Bool
  findings : Array Json
  deriving ToJson

private def declarations (moduleName : Name) : MetaM (Std.HashMap (Nat × Nat × String) ConstantInfo) := do
  let env ← getEnv
  let some idx := env.getModuleIdx? moduleName | throwError "module missing: {moduleName}"
  let mut found : Std.HashMap (Nat × Nat × String) ConstantInfo := {}

  for name in env.header.moduleData[idx.toNat]!.constNames do
    let some range ← findDeclarationRanges? name | continue
    let some info := env.find? name | continue
    if !(info.isDefinition || info.isTheorem || isStructure env name) then continue

    if (privateToUserName name).isInternal || env.isProjectionFn name then continue

    let pos := range.selectionRange.pos
    found := found.insert (pos.line, pos.column, baseName (privateToUserName name)) info

  return found

private def references (info : ConstantInfo) (modules : NameSet) : MetaM (Array String) := do
  let some value := info.value? | return #[]
  let env ← getEnv

  return value.getUsedConstants.filterMap fun target => do
    let idx ← env.getModuleIdxFor? target
    guard (modules.contains env.header.moduleNames[idx.toNat]! && target != info.name)

    return target.toString

private def inspectDecl (decl : Declaration) (scope : FunctionScope) : Scan (Option Link) := do
  let info := decl.info
  let name := info.name
  let sourceName := privateToUserName name
  let pos := decl.pos
  let label := baseName sourceName
  fact pos <| json% {"kind":"identifier","name":$label,"single":false}

  if isStructure (← getEnv) name then
    let items ← fields name
    emitShape pos ⟨"model", items.size, 0⟩

    return none

  if info.isTheorem || (← isProp info.type) || info.type.isSort then return none

  let count ← inspectFunction decl scope
  let targets ← references info scope.modules

  return some ⟨label, name.toString, ← location pos, !isPrivateName name,
    targets, selections decl.syntaxNode targets, count⟩

structure Project where
  modules : NameSet
  signatures : IO.Ref (Std.HashMap Expr Nat)

private def signature (project : Project) (info : ConstantInfo) : IO String := do
  let some value := info.value? | return ""
  let table ← project.signatures.get
  let key := table.getD value table.size
  project.signatures.set (table.insert value key)

  return toString key

private def inspectCommands (commands : Array Syntax) (project : Project) : Scan (Array Link) := do
  let source ← read
  let table ← declarations source.moduleName
  let mut previous := Syntax.missing
  let mut cursor := 0
  let mut links := #[]

  for cmd in commands do
    between previous cmd
    previous := cmd
    cursor ← blankLines cmd cursor
    let mut names : NameSet := {}

    if declaration cmd && cmd[1][1][0].isIdent then
      let id := cmd[1][1][0]
      let pos ← startOf id

      if let some info := table[(pos.line, pos.column, baseName id.getId)]? then
        if containsNode cmd `Lean.Parser.Tactic.tacticHave__ || containsNode cmd `Lean.Parser.Term.have then
          names ← proofNames info

        let scope := FunctionScope.mk project.modules (← signature project info)

        if let some item ← inspectDecl ⟨info, cmd, pos⟩ scope then
          links := links.push item

    visitSyntax cmd ⟨names, !cmd[1].isOfKind ``Parser.Command.theorem⟩

  checkGap cursor (source.lines.size + 1)

  return links

def inspectFile (source : Source) (project : Project) : MetaM FileReport := do
  let (commands, imports) ← parse source (← getEnv)
  let (bindings, out) ← ((inspectCommands commands project).run source).run {}
  let deps := imports.filterMap fun name =>
    if project.modules.contains name then some (name.toString.replace "." "/" ++ ".lean") else none

  let helper := (commands.filter declaration).size == 1 && bindings.size == 1

  return ⟨source.path, source.lines.size, deps, bindings, out.facts, helper, out.findings⟩

end Inspect
