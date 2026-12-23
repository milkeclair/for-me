import Lean.Data.Json

open Lean

structure FileSize where
  lines : Nat
  deriving FromJson

structure IdentifierInfo where
  name : String
  single : Bool
  deriving FromJson

structure FunctionInfo where
  key : String
  parameters : Nat
  hasFixedParameters : Bool
  statements : Nat
  wrapper : Bool
  signature : String
  deriving FromJson

structure CallInfo where
  arguments : Nat
  boolean : Bool
  deriving FromJson

structure Spacing where
  declarations : Nat
  adjacent : Bool
  deriving FromJson

inductive ShapeRole where
  | model | input | output | usage
  deriving FromJson, DecidableEq

structure Shape where
  role : ShapeRole
  properties : Nat
  unused : Nat
  deriving FromJson

structure Transfer where
  source : String
  target : String
  properties : Nat
  deriving FromJson

structure Visibility where
  entry : Bool
  declared : Bool
  deriving FromJson

structure Dependency where
  source : String
  target : String
  groups : List String
  sourceGenerated : Bool
  visibility : Visibility
  test : Bool
  typeOnly : Bool
  deriving FromJson

structure Helper where
  lines : Nat
  statements : Nat
  consumers : Nat
  merged : Nat
  deriving FromJson

structure Reachability where
  production : Bool
  tests : Bool
  deriving FromJson

structure PackageUsage where
  imports : Reachability
  deriving FromJson

structure FunctionUsage where
  owner : Reachability
  calls : Reachability
  exported : Bool
  deriving FromJson

structure Selection where
  root : String
  exposed : Bool
  deriving FromJson

structure Operation where
  target : String
  sources : List String
  groups : List String
  selections : List Selection
  entry : Bool
  allowed : Bool
  hasReason : Bool
  deriving FromJson

inductive Subject where
  | operation (info : Operation)
  | packageUsage (info : PackageUsage)
  | functionUsage (info : FunctionUsage)
  | file (size : FileSize)
  | identifier (binding : IdentifierInfo)
  | function (info : FunctionInfo)
  | call (info : CallInfo)
  | spacing (gap : Spacing)
  | shape (info : Shape)
  | forward (edge : Transfer)
  | dependency (edge : Dependency)
  | helper (info : Helper)

structure Fact where
  id : Nat
  subject : Subject

structure Rule where
  name : String
  message : String
  run : Array Fact → Array Nat

def selectFacts (check : Subject → Bool) (facts : Array Fact) : Array Nat :=
  facts.filterMap fun fact =>
    if check fact.subject then some fact.id else none

theorem selected_iff (check : Subject → Bool) (facts : Array Fact) (id : Nat) :
    id ∈ selectFacts check facts ↔
      ∃ f ∈ facts, check f.subject = true ∧ f.id = id := by
  simp [selectFacts, Array.mem_filterMap]
