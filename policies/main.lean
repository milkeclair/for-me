import protocol.request
import protocol.response
import registry

open Lean

def main (args : List String) : IO Unit := do
  if args == ["--catalog"] then
    IO.println (Json.mkObj [
      ("common", toJson (rules.map metadata)),
      ("go", toJson (goRules.map metadata))
    ]).compress
    return

  let input ← (← IO.getStdin).readToEnd
  let facts ← IO.ofExcept (Json.parse input >>= fromJson? >>= decode)

  let diagnostics := findings (rules ++ goRules) facts
  if args == ["--explain"] then
    IO.println (Json.mkObj [("diagnostics", diagnostics), ("decisions", decisions facts)]).compress
  else
    IO.println diagnostics.compress
