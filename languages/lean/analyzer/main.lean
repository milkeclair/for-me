import project

open Lean Inspect

unsafe def main (args : List String) : IO Unit := do
  initSearchPath (← findSysroot)
  enableInitializersExecution
  let targets := args.toArray.map String.toName
  let imports := targets.map fun name => {module := name : Import}
  let env ← importModules imports {} (loadExts := true)
  let project := Project.mk (NameSet.ofList targets.toList) (← IO.mkRef {})
  let mut results := #[]

  for name in targets do
    let path := name.toString.replace "." "/" ++ ".lean"
    let text := (← IO.FS.readFile path).crlfToLf
    let fileMap := FileMap.ofString text
    let lines := (text.dropSuffix "\n").toString.splitOn "\n"
    let source := Source.mk path fileMap lines.toArray name
    let (output, _, _) ← (inspectFile source project).toIO {fileName := path, fileMap} {env}
    results := results.push output

  IO.println (toJson results).compress
