import rules.organization.width
import rules.organization.repetition
import rules.organization.ownership
import rules.organization.scattered
import rules.organization.exposure
import rules.organization.aggregation

open Lean

namespace Organization

private def policies := [
  directoryWidth, repeatedPrefix, mixedOwnership, scatteredUse,
  exposedImplementation, mixedAggregation
]

def catalog := policies.map fun policy =>
  json% {"rule":$(policy.name), "level":"error", "message":$(policy.message)}

def review (surface : Surface) : Array Json := Id.run do
  let some input := surface.declarations.inventory | return #[]
  let ctx : Context := ⟨graphOf input, input, surface.declarations, surface.separations.getD #[]⟩

  return policies.toArray.flatMap fun policy =>
    (policy.check ctx).map fun problem =>
      json% {"rule":$(policy.name),"file":$(problem.file),
             "message":$(problem.message),"evidence":$(problem.evidence)}

end Organization
