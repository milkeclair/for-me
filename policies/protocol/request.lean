import facts.tree
import facts.scope

open Lean

private def decodeSubject (item : Json) : Except String Subject := do
  match ← item.getObjValAs? String "kind" with
  | "packageUsage" => return .packageUsage (← fromJson? item)
  | "functionUsage" => return .functionUsage (← fromJson? item)
  | "file" => return .file (← fromJson? item)
  | "identifier" => return .identifier (← fromJson? item)
  | "function" => return .function (← fromJson? item)
  | "call" => return .call (← fromJson? item)
  | "spacing" => return .spacing (← fromJson? item)
  | "shape" => return .shape (← fromJson? item)
  | "forward" => return .forward (← fromJson? item)
  | "import" => return .dependency (← fromJson? item)
  | "fileImport" =>
    let edge : Dependency ← fromJson? item
    let files : FileLink := ⟨edge.source, edge.target⟩
    return .dependency { edge with
      files := some files
      source := directoryName (directoryOf files.source)
      target := directoryName (directoryOf files.target) }
  | "helper" => return .helper (← fromJson? item)
  | kind => throw s!"未知の判定対象です: {kind}"

def decode (items : Array Json) : Except String (Array Fact) :=
  items.filterMapM fun item => do
    let id ← item.getObjValAs? Nat "id"
    let subject ← (decodeSubject item).mapError fun reason => s!"fact {id}: {reason}"
    let generated ← item.getObjValAs? Bool "sourceGenerated"

    return if inScope generated subject then some ⟨id, subject⟩ else none
