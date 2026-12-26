import facts.tree

open Lean

namespace Organization

abbrev Names := Std.HashSet String

abbrev Index := Std.HashMap String Names

structure Graph where
  directories : Index := {}
  roots : Names := {}
  incoming : Index := {}
  outgoing : Index := {}
  runtime : Index := {}

def folder (file : String) := directoryName (directoryOf file)

def members (index : Index) (key : String) := index.getD key {}

def add (index : Index) (link : String × String) : Index :=
  index.insert link.1 ((members index link.1).insert link.2)

def ordered (names : Names) := names.toList.mergeSort

def graphOf (source : Inventory) : Graph := Id.run do
  let files := Std.HashSet.ofList source.files.toList
  let mut graph : Graph := {roots := Std.HashSet.ofList source.roots.toList}

  for file in files do
    graph := {graph with directories := add graph.directories (folder file, file)}

  for edge in source.edges do
    let ⟨fromFile, target, runtime⟩ := edge

    if fromFile == target || !files.contains fromFile || !files.contains target then continue

    graph := {graph with
      incoming := add graph.incoming (target, fromFile)
      outgoing := add graph.outgoing (fromFile, target)
      runtime := if runtime then add graph.runtime (fromFile, target) else graph.runtime}

  return graph

structure Problem where
  file : String
  message : String
  evidence : Json

structure Context where
  graph : Graph
  input : Inventory
  declarations : Declarations
  separations : Array Separation

structure Policy where
  name : String
  message : String
  check : Context → Array Problem

def inFolders (folders : Index) (inspect : String → Names → Array Problem) :=
  folders.keys.mergeSort.toArray.flatMap fun dir => inspect dir (members folders dir)

end Organization
