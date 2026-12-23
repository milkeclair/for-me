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

  IO.println (findings (rules ++ goRules) facts).compress
