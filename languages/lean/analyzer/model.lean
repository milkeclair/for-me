import Lean

open Lean Meta

namespace Inspect

structure Source where
  path : String
  text : FileMap
  lines : Array String
  moduleName : Name

structure Output where
  facts : Array Json := #[]
  findings : Array Json := #[]

abbrev Scan := ReaderT Source (StateT Output MetaM)

def startOf (node : Syntax) : Scan Position := do
  return (← read).text.toPosition (node.getPos?.getD 0)

def endOf (node : Syntax) : Scan Position := do
  return (← read).text.toPosition (node.getTailPos?.getD 0)

def location (pos : Position) : Scan String := do
  return s!"{(← read).path}:{pos.line}:{pos.column + 1}"

def fact (pos : Position) (subject : Json) : Scan Unit := do
  let file ← location pos
  modify fun out => {out with facts := out.facts.push (Json.mkObj [
    ("file", toJson file), ("subject", subject), ("insert", toJson pos.line)])}

def report (pos : Position) (rule : String) : Scan Unit := do
  let file ← location pos
  modify fun out => {out with findings := out.findings.push (Json.mkObj [
    ("file", toJson file), ("rule", toJson rule), ("line", toJson pos.line)])}

def nodes (node : Syntax) (kind : Name) :=
  node.getArgs.filter (·.isOfKind kind)

def containsNode (node : Syntax) (kind : Name) :=
  (node.find? (·.isOfKind kind)).isSome

def declaration (node : Syntax) :=
  node.isOfKind ``Parser.Command.declaration

def identifier (node : Syntax) : Scan Unit := do
  if !node.isIdent then return

  let name := node.getId.getString!
  fact (← startOf node) <| json% {"kind":"identifier","name":$name,"single":false}

end Inspect
