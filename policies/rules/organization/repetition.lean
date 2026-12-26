import rules.organization.graph

namespace Organization

private def words (file : String) : List String := Id.run do
  let name := (parts file).getLast?.getD ""
  let stem := String.intercalate "." (name.splitOn ".").dropLast
  let chars := stem.toList.toArray
  let mut result := []
  let mut word := ""

  for i in [:chars.size] do
    let c := chars[i]!
    let separator := [' ', '.', '_', '-'].contains c
    let prev := word.toList.getLast?.getD ' '
    let next := chars[i+1]?.getD ' '
    let boundary := c.isUpper && (prev.isLower || prev.isDigit || (prev.isUpper && next.isLower))

    if (separator || boundary) && !word.isEmpty then
      result := word.toLower :: result
      word := ""

    if !separator then word := word.push c

  if !word.isEmpty then result := word.toLower :: result

  return result.reverse

private def buckets (files : Names) : Index := Id.run do
  let mut index : Index := {}

  for file in files do
    let tokens := words file

    for n in [1:tokens.length] do
      index := add index (String.intercalate " " (tokens.take n), file)

  return index

-- 同じ親の全規約を列挙するレジストリだけでは、特定の接頭辞のまとまりを裏付けられない。
private def connections (graph : Graph) (group : Names) : Option (List (String × String)) := do
  let first ← group.toList.head?
  let dir := folder first
  let mut adjacent : Index := {}
  let mut links := []

  for target in group do
    for caller in members graph.incoming target do
      let uses := members graph.runtime caller

      if !uses.contains target then continue

      if !group.contains caller &&
          (members graph.outgoing caller).toList.any (fun f => folder f == dir && !group.contains f) then
        continue

      links := (caller, target) :: links
      adjacent := add (add adjacent (caller, target)) (target, caller)

  let mut visited : Names := {}
  let mut pending := [first]

  while !pending.isEmpty do
    let x :: rest := pending | break
    pending := rest

    if visited.contains x then continue

    visited := visited.insert x
    pending := (members adjacent x).toList ++ pending

  guard (group.toList.all visited.contains)

  return links.mergeSort fun a b => a.1 < b.1 || (a.1 == b.1 && a.2 <= b.2)

private def inspect (graph : Graph) (files : Names) : Array Problem := Id.run do
  let groups := buckets files
  let mut reported : Names := {}
  let mut issues := #[]
  let sorted := groups.keys.mergeSort fun a b =>
    (a.splitOn " ").length > (b.splitOn " ").length ||
    ((a.splitOn " ").length == (b.splitOn " ").length && a < b)

  for key in sorted do
    let group := members groups key

    if group.size < 3 || group.size == files.size then continue

    if group.toList.any (fun f => reported.contains f || graph.scope.roots.contains f) then continue

    let some links := connections graph group | continue

    reported := reported.union group
    let names := ordered group
    let dir := folder names.head!

    issues := issues.push (Problem.mk dir
      s!"「{key}」で始まる{group.size}ファイルが依存・併用でつながっています。{String.intercalate "、" names}"
      (json% {"prefix":$key,"files":$names,"links":$links}))

  return issues

def repeatedPrefix : Policy :=
  ⟨"modules/repeatedPrefix", "同じ接頭辞のファイルが連携しています。",
    fun ctx => inScopes (ctx.graph.directories, ctx.graph.scope.tests) fun _ files => inspect ctx.graph files⟩

end Organization
