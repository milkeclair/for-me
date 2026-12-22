import facts.subject

open Lean

def metadata (r : Rule) : Json := Json.mkObj [
  ("rule", toJson r.rule), ("level", toJson "error"), ("message", toJson r.message)]

def findings (rules : List Rule) (facts : Array Fact) : Json :=
  Json.arr <| rules.toArray.flatMap fun r =>
    (r.run facts).map fun id => Json.mkObj [
      ("rule", toJson r.rule), ("id", toJson id), ("message", toJson r.message)]
