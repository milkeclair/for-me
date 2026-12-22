import protocol.request
import registry
import protocol.response

open Lean

def main (args : List String) : IO Unit := do
  if args == ["--catalog"] then
    IO.println (toJson (rules.map metadata)).compress
    return
  let input ← (← IO.getStdin).readToEnd
  let facts ← IO.ofExcept (Json.parse input >>= fromJson? >>= decode)
  IO.println (findings rules facts).compress
