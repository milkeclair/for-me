import rules.modules.fileCycles
import protocol.request
import protocol.response
import registry

open Lean

private def analyze (input : Json) : Except String Json := do
  let items ← input.getObjValAs? (Array Json) "facts"
  let facts ← decode items
  let surface ← input.getObjValAs? (Option Surface) "review"
  let decisions := (surface.map reviewBoundaries).getD #[]
  let checks := decisions.mapIdx fun index decision =>
    Fact.mk (items.size + index) (.moduleBoundary decision)

  return Json.mkObj [
    ("diagnostics", findings (rules ++ goRules) (facts ++ checks)),
    ("fileCycles", toJson (fileCycles facts)),
    ("decisions", toJson decisions)
  ]

def main (args : List String) : IO Unit := do
  if args == ["--catalog"] then
    IO.println (Json.mkObj [
      ("common", toJson (rules.map metadata)),
      ("go", toJson (goRules.map metadata))
    ]).compress
    return

  let input ← IO.ofExcept (Json.parse (← (← IO.getStdin).readToEnd))
  if args == ["--explain"] then
    IO.println (← IO.ofExcept (analyze input)).compress
  else
    let facts ← IO.ofExcept (fromJson? input >>= decode)
    IO.println (findings (rules ++ goRules) facts).compress
