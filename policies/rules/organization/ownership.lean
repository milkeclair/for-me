import rules.organization.graph

namespace Organization

-- 別の入口で探索を止め、複数の起点から到達できる実装を共有として残す。
private def trace (outgoing : Index) (entries : Names) : Index := Id.run do
  let mut owners : Index := {}

  for entry in entries do
    let mut pending := [entry]

    while !pending.isEmpty do
      let node :: rest := pending | break
      pending := rest

      for file in members outgoing node do
        if folder file != folder entry || entries.contains file then continue

        if (members owners file).contains entry then continue

        owners := add owners (file, entry)
        pending := file :: pending

  return owners

private def inspect (graph : Graph) (files : Names) : Array Lean.Json := Id.run do
  let entries := files.filter fun file =>
    graph.roots.contains file || (members graph.incoming file).toList.any (!files.contains ·)
  let owners := trace graph.outgoing entries
  let mut groups : Index := {}
  let mut unknown : Names := {}

  for file in files do
    if entries.contains file then continue

    let sources := members owners file

    if sources.isEmpty then unknown := unknown.insert file

    if let [entry] := sources.toList then
      groups := add groups (entry, file)

  let mut results := #[]

  for entry in ordered entries do
    let group := members groups entry

    if group.size < 2 then continue

    if group.toList.any (fun file => (members graph.incoming file).toList.any unknown.contains) then
      continue

    results := results.push (json% {"entry":$entry, "exclusive":$(ordered group)})

  return results

def mixedOwnership : Policy :=
  ⟨"modules/mixedOwnership", "複数の入口の専用実装が混在しています。",
    fun ctx => inFolders ctx.graph.directories fun dir files =>
      let groups := inspect ctx.graph files
      if groups.size < 2 then #[] else
        #[⟨dir, s!"{groups.size}つの入口の専用実装が混在しています。入口ごとに所属を整理してください。",
          json% {"owners":$groups}⟩]⟩

end Organization
