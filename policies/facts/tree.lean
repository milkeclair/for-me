import facts.path
import Std.Data.HashMap
import Std.Data.HashSet

abbrev Directory := List String

def directoryOf (location : String) : Directory :=
  (parts (location.replace "\\" "/")).dropLast

def directoryName (directory : Directory) :=
  if directory.isEmpty then "." else String.intercalate "/" directory

def commonParent (left right : Directory) : Directory :=
  let (suffix, _) := diverge left right
  left.take (left.length - suffix.length)

-- 同じディレクトリ内の選択や親子間の選択から兄弟の公開範囲を推測しない。
def selectionRoot (locations : List String) : Option Directory := do
  let folders := locations.map directoryOf
  let first :: rest := folders | none
  let root := rest.foldl commonParent first
  guard (!folders.contains root)

  return root

abbrev Scopes := Std.HashMap Directory (Std.HashSet String)

def dispatchScopes (selectors : Array (List String)) : Scopes := Id.run do
  let mut scopes : Scopes := {}

  for locations in selectors do
    let some root := selectionRoot locations | continue
    let exposed := scopes.getD root {}
    scopes := scopes.insert root (locations.foldl (fun acc name => acc.insert name) exposed)

  return scopes

structure Crossing where
  source : Directory
  target : Directory

-- 参照元が親の外側でも、参照先に最も近い境界が公開範囲を決める。
def nearestScope (scopes : Scopes) (route : Crossing) : Option (Std.HashSet String) :=
  let ⟨source, target⟩ := route
  (List.range target.length).reverse.findSome? fun depth => do
    let exposed ← scopes[target.take depth]?
    let owner := target.take (depth + 1)
    guard (!owner.isPrefixOf source)

    return exposed

theorem commonParent_refl (directory : Directory) :
    commonParent directory directory = directory := by
  have shared : diverge (directory ++ []) (directory ++ []) = diverge [] [] := diverge_common_prefix directory [] []
  simp only [List.append_nil, diverge] at shared
  simp only [commonParent, shared, List.length_nil, Nat.sub_zero, List.take_length]

def sourcePath (location : String) : String :=
  (location.splitOn ":").headD ""

def bindingKey (item : Binding) : String :=
  let file := (parts (sourcePath item.location)).getLast?.getD ""
  s!"{file}#{item.name}"

def matchesName (item : Binding) (name : String) :=
  item.name == name || bindingKey item == name
