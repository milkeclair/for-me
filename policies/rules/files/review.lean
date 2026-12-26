import rules.files.levels
import rules.files.responsibilities

open Lean

namespace FileRoles

private def rules := [
  ("files/mixedLevels", "依存の上位と下位の処理が同居しています。", levels),
  ("files/mixedResponsibilities", "専用関数を持つ独立した処理群が同居しています。", responsibilities)
]

def catalog := rules.map fun (name, message, _) =>
  json% {"rule":$name,"message":$message,"level":"error"}

def review (inventory : Option Inventory) : Array Json := Id.run do
  let some input := inventory | return #[]
  let some calls := input.scope.calls | return #[]
  let tests := Std.HashSet.ofList (input.scope.tests.toList.map (·.path))
  let graph := graphOf calls tests

  return rules.toArray.flatMap fun (rule, _, analyze) =>
    let issues := analyze graph
    issues.keys.mergeSort.toArray.map fun file =>
      let issue := issues[file]?.get!
      json% {"rule":$rule,"file":$file,"message":$(issue.message),
        "unknown":$(issue.unknown),"evidence":$(issue.evidence)}

end FileRoles
