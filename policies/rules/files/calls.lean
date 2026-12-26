import facts.tree
import Lean.Util.SCC

open Lean

namespace FileRoles

abbrev Names := Std.HashSet String

abbrev Index := Std.HashMap String Names

structure Graph where
  nodes : Std.HashMap String Routine := {}
  files : Index := {}
  forward : Index := {}
  reverse : Index := {}
  sites : Array CallSite := #[]

def members (index : Index) (key : String) := index.getD key {}

def add (index : Index) (edge : String × String) : Index :=
  index.insert edge.1 ((members index edge.1).insert edge.2)

def precedes (left right : String) : Bool := Id.run do
  let [file, row, col] := left.splitOn ":" | return left <= right
  let [other, line, column] := right.splitOn ":" | return left <= right

  if file != other then return file < other

  if row != line then return row.toNat?.getD 0 < line.toNat?.getD 0

  return col.toNat?.getD 0 <= column.toNat?.getD 0

def ordered (names : Names) := names.toList.mergeSort precedes

def graphOf (calls : Calls) (tests : Names) : Graph := Id.run do
  let mut graph : Graph := {}

  for item in calls.nodes do
    let file := sourcePath item.location
    graph := {graph with
      nodes := graph.nodes.insert item.location item
      files := add graph.files (file, item.location)}

  for site in calls.links do
    let ⟨caller, target, _, direct⟩ := site

    if caller == target || !graph.nodes.contains target then continue

    if tests.contains (sourcePath caller) != tests.contains (sourcePath target) then continue

    graph := {graph with sites := graph.sites.push site}

    if direct && graph.nodes.contains caller then
      graph := {graph with
        forward := add graph.forward (caller, target)
        reverse := add graph.reverse (target, caller)}

  return graph

structure Finding where
  message : String
  evidence : Json
  unknown : Bool := false
  deriving Inhabited

def describe (nodes : Std.HashMap String Routine) (names : Names) :=
  (ordered names).map fun key => nodes[key]!

end FileRoles
