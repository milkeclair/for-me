import registry
import protocol.response

open Lean

private def decode (items : Array Json) : Except String (Array Fact) := do
  let defaults ← (toJson ({ id := 0, kind := "" } : Fact)).getObj?
  items.mapM fun item => do
    let fields ← item.getObj?
    let merged := fields.foldl (fun obj key value => obj.insert key value) defaults
    fromJson? (.obj merged)

def main (args : List String) : IO Unit := do
  if args == ["--catalog"] then
    IO.println (toJson (rules.map metadata)).compress
    return
  let input ← (← IO.getStdin).readToEnd
  let facts ← IO.ofExcept (Json.parse input >>= fromJson? >>= decode)
  IO.println (findings rules facts).compress
