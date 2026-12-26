import Lean.Data.Json

open Lean

structure FileEdge where
  source : String
  target : String
  runtime : Bool
  deriving FromJson

structure Slot where
  file : String
  target : String
  shape : String
  slot : String
  deriving FromJson

-- 経路が途中で途切れても、独立に調べ終えた条件は利用できる。
structure Completeness where
  construction : Bool
  sources : Bool
  types : Bool
  deriving FromJson

structure GenerationPath where
  known : Option Completeness
  reason : Option String
  types : List String
  sources : List String
  constructed : Nat
  deriving FromJson

structure Aggregation where
  location : String
  paths : Array GenerationPath
  excluded : Option String
  deriving FromJson

structure Binding where
  name : String
  location : String
  deriving FromJson, BEq

structure UseLink where
  owner : String
  target : String
  use : String
  flow : String
  deriving FromJson

structure SourceUnit where
  path : String
  root : Bool
  body : Bool
  exports : Array Binding
  links : Array UseLink
  deriving FromJson

structure Routine where
  location : String
  name : String
  receiver : String
  visible : Bool
  deriving FromJson, ToJson, Inhabited

structure CallSite where
  owner : String
  target : String
  use : String
  direct : Bool
  deriving FromJson, ToJson, Inhabited

structure Calls where
  nodes : Array Routine
  links : Array CallSite
  deriving FromJson

structure FileScope where
  calls : Option Calls
  roots : Array String
  tests : Array SourceUnit
  deriving FromJson

structure Inventory where
  files : Array String
  scope : FileScope
  edges : Array FileEdge
  slots : Array Slot
  aggregates : Array Aggregation
  deriving FromJson

structure Separation where
  left : String
  right : String
  deriving FromJson, BEq, Hashable, ToJson
