import rules.modules.imports.visibility

namespace Layout

structure Flags where
  root : Bool := false
  body : Bool := false
  forwarded : Bool := false
  deriving Inhabited

structure Folder where
  children : Array Directory := #[]
  bindings : Array Binding := #[]
  flags : Flags := {}
  external : Std.HashSet String := {}
  deriving Inhabited

abbrev Folders := Std.HashMap Directory Folder

abbrev Calls := Std.HashMap String (Array String)

structure Index where
  folders : Folders
  calls : Calls
  results : Calls
  scopes : Scopes
  intents : Std.HashMap String Intent

private def addParents (folders : Folders) (dir : Directory) : Folders := Id.run do
  let mut result := folders

  for depth in [:dir.length] do
    let parent := dir.take depth
    let child := dir.take (depth + 1)
    let folder := result.getD parent {}

    if !folder.children.contains child then
      result := result.insert parent {folder with children := folder.children.push child}

  return result

private def collect (files : Array SourceUnit) : Folders := Id.run do
  let mut folders : Folders := {}

  for file in files do
    if !file.body && file.exports.isEmpty && !file.root then continue

    let dir := directoryOf file.path
    folders := addParents folders dir
    let folder := folders.getD dir {}
    let localDefs := file.exports.filter (fun item => directoryOf item.location == dir)
    folders := folders.insert dir {folder with
      flags := {
        root := folder.flags.root || file.root
        body := folder.flags.body || file.body
        forwarded := folder.flags.forwarded || localDefs.size < file.exports.size
      }
      bindings := (folder.bindings ++ localDefs).toList.eraseDups.toArray}

  return folders

private def invalidUses (decisions : Array BoundaryDecision) : Std.HashSet String := Id.run do
  let mut invalid : Std.HashSet String := {}

  for decision in decisions do
    for op in decision.functions do
      for user in op.users do
        if [.missing, .internalUse, .restricted].contains user.basis then
          invalid := invalid.insert user.location

  return invalid

def index (surface : Surface) (review : Visibility.View × Array BoundaryDecision) : Index := Id.run do
  let (view, decisions) := review
  let files := Visibility.reachable surface.declarations.files view
  let mut folders := collect files
  let invalid := invalidUses decisions
  let mut calls : Calls := {}

  let mut results : Calls := {}

  for file in files do
    for link in file.links do
      if invalid.contains link.use || Visibility.includes view.blocked (link.use, link.target) then continue

      calls := calls.insert link.owner ((calls.getD link.owner #[]).push link.target)

      if !link.flow.isEmpty then
        let outputs := results.getD link.owner #[]

        if !outputs.contains link.flow then
          results := results.insert link.owner (outputs.push link.flow)

        if link.flow != link.owner then
          calls := calls.insert link.flow ((calls.getD link.flow #[]).push link.target)

      let target := directoryOf link.target

      if target.isPrefixOf (directoryOf link.owner) then continue

      let some folder := folders[target]? | continue
      folders := folders.insert target {folder with external := folder.external.insert link.target}

  let intents := Std.HashMap.ofList (surface.intents.toList.map fun item => (item.directory, item))

  return ⟨folders, calls, results, dispatchScopes surface.declarations.selectors, intents⟩

-- 同じ階層の補助関数を経由する場合も、最初に越えた子の境界だけを数える。
def childrenUsed (calls : Calls) (item : Binding) : Std.HashSet Directory := Id.run do
  let dir := directoryOf item.location
  let mut seen : Std.HashSet String := {}
  let mut children : Std.HashSet Directory := {}
  let mut pending := [item.location]

  for _ in [:calls.size + 1] do
    if pending.isEmpty then break

    let batch := pending
    pending := []

    for owner in batch do
      if seen.contains owner then continue

      seen := seen.insert owner

      for target in calls.getD owner #[] do
        let path := directoryOf target

        if path == dir then pending := target :: pending
        else if dir.isPrefixOf path then children := children.insert (path.take (dir.length + 1))

  return children

end Layout
