import facts.subject

open Lean

def metadata (rule : Rule) : Json := Json.mkObj [
  ("rule", toJson rule.name),
  ("level", toJson "error"),
  ("message", toJson rule.message)
]

def findings (rules : List Rule) (facts : Array Fact) : Json :=
  Json.arr <| rules.toArray.flatMap fun rule =>
    (rule.run facts).map fun id => Json.mkObj [
      ("rule", toJson rule.name),
      ("id", toJson id),
      ("message", toJson rule.message)
    ]
