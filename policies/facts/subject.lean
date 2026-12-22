import Lean.Data.Json
import Lean.Elab.Tactic.Omega

open Lean

structure Fact where
  id : Nat
  kind : String
  name : String := ""
  single : Bool := false
  count : Nat := 0
  wrapper : Bool := false
  key : String := ""
  signature : String := ""
  statements : Nat := 0
  boolean : Bool := false
  adjacent : Bool := false
  role : String := ""
  unused : Nat := 0
  source : String := ""
  target : String := ""
  groups : List String := []
  external : Bool := false
  test : Bool := false
  typeOnly : Bool := false
  consumers : Nat := 0
  merged : Nat := 0
  deriving ToJson, FromJson

structure Rule where
  rule : String
  message : String
  run : Array Fact → Array Nat

def selectFacts (kind : String) (check : Fact → Bool) (facts : Array Fact) : Array Nat :=
  facts.filterMap fun fact =>
    if fact.kind == kind && check fact then some fact.id else none

theorem selected_iff (kind : String) (check : Fact → Bool) (facts : Array Fact) (id : Nat) :
    id ∈ selectFacts kind check facts ↔
      ∃ f ∈ facts, f.kind = kind ∧ check f = true ∧ f.id = id := by
  simp [selectFacts, Array.mem_filterMap]
  grind
