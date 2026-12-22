import Lean.Data.Json
import Lean.Elab.Tactic.Omega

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

structure Dependency where
  source : String
  target : String
  groups : List String
  external : Bool
  test : Bool
  typeOnly : Bool
  deriving FromJson

structure Helper where
  lines : Nat
  statements : Nat
  consumers : Nat
  merged : Nat
  deriving FromJson

inductive Subject where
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
  rule : String
  message : String
  run : Array Fact → Array Nat

def selectFacts (check : Subject → Bool) (facts : Array Fact) : Array Nat :=
  facts.filterMap fun fact =>
    if check fact.subject then some fact.id else none

theorem selected_iff (check : Subject → Bool) (facts : Array Fact) (id : Nat) :
    id ∈ selectFacts check facts ↔
      ∃ f ∈ facts, check f.subject = true ∧ f.id = id := by
  simp [selectFacts, Array.mem_filterMap]
