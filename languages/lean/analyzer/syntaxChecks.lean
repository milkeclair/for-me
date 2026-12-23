import proofs
import spacing

open Lean Meta

namespace Inspect

private def booleanArgument (term : Syntax) : Bool :=
  term.isIdent && [`true, `false].contains term.getId

private def isSequence (node : Syntax) : Bool :=
  node.isOfKind `null && node.getArgs.any (fun item =>
    item.isOfKind `Lean.Parser.Term.doSeqItem || item.isOfKind `Lean.cdot ||
    item.isOfKind `Lean.Parser.Term.matchAlt || item.getKind.toString.startsWith "Lean.Parser.Tactic.")

partial def visitSyntax (node : Syntax) (names : NameSet) : Scan Unit := do
  if node.isAtom || node.isIdent || node.isMissing then return

  if node.getKind.toString.startsWith "Lean.Parser.Term.quot" then return

  checkProof node names

  if isSequence node then sequence node.getArgs

  if node.isOfKind ``Parser.Term.app && node[1].getArgs.any booleanArgument then
    let size := node[1].getNumArgs
    fact (← startOf node) <| json% {"kind":"call","arguments":$size,"boolean":true}

  for child in node.getArgs do
    visitSyntax child names

def parse (source : Source) (env : Environment) : IO (Array Syntax × Array Name) := do
  let input := Parser.mkInputContext source.text.source source.path
  let (header, initial, messages) ← Parser.parseHeader input
  let mut parser := initial
  let mut commands := #[]

  repeat
    let (cmd, next, log) := Parser.parseCommand input {env, options := {}} parser messages

    if log.hasErrors then
      let message ← log.toList.head!.toString
      throw <| IO.userError message

    if Parser.isTerminalCommand cmd then break

    commands := commands.push cmd
    parser := next

  return (commands, (Elab.headerToImports header false).map (·.module))

end Inspect
