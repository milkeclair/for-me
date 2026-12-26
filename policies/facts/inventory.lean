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

structure Aggregation where
  location : String
  closed : Bool
  types : List String
  sources : List String
  constructed : Nat
  deriving FromJson

structure Inventory where
  files : Array String
  roots : Array String
  edges : Array FileEdge
  slots : Array Slot
  aggregates : Array Aggregation
  deriving FromJson

structure Separation where
  left : String
  right : String
  deriving FromJson, BEq, Hashable, ToJson
