import facts.inventory
import Lean.Data.Json

open Lean

structure Operation where
  name : String
  location : String
  entry : Bool
  users : Array String
  deriving FromJson

structure Intent where
  directory : String
  api : Option (List String)
  kind : Option String
  entry : Option (List String)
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

structure Declarations where
  inventory : Option Inventory
  inactive : Array String
  files : Array SourceUnit
  functions : Array Operation
  selectors : Array (List String)
  deriving FromJson

structure Surface where
  separations : Option (Array Separation)
  declarations : Declarations
  groups : List String
  intents : Array Intent
  deriving FromJson

inductive Basis where
  | localUse | entry | group | selected | declared | missing | internalUse | restricted
  deriving ToJson, DecidableEq

structure Reference where
  location : String
  basis : Basis
  deriving ToJson

structure Exposure where
  name : String
  location : String
  users : Array Reference
  deriving ToJson

structure BoundaryDecision where
  directory : String
  functions : Array Exposure
  errors : Array String
  deriving ToJson
