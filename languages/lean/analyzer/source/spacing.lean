import source.model
open Lean

namespace Inspect

private def control (node : Syntax) : Bool :=
  [`Lean.Parser.Term.doIf, `Lean.Parser.Term.doUnless, `Lean.Parser.Term.doFor,
   `Lean.Parser.Term.doWhile, `Lean.Parser.Term.doRepeat, `Lean.Parser.Term.doMatch,
   `Lean.Parser.Tactic.induction, `Lean.Parser.Tactic.cases].contains node.getKind

private def branch (node : Syntax) : Bool :=
  [`Lean.cdot, `Lean.Parser.Tactic.inductionAlt, `Lean.Parser.Tactic.case].contains node.getKind

private def binding (node : Syntax) : Bool :=
  [`Lean.Parser.Term.doLet, `Lean.Parser.Term.doLetElse, `Lean.Parser.Tactic.tacticHave__,
   `Lean.Parser.Tactic.tacticLet__].contains node.getKind

private def spacingRule (before after : Syntax) : Option String := Id.run do
  if branch before && branch after then return some "spacing/betweenCases"

  if after.isOfKind ``Parser.Tactic.exact || after.isOfKind `Lean.Parser.Term.doReturn then
    return some "spacing/beforeReturn"

  if control before || control after then return some "spacing/aroundControl"

  return none

-- 同一行の式や区切り記号の内側には改行を挿入しない。
def sequence (items : Array Syntax) : Scan Unit := do
  let mut previous := Syntax.missing
  let mut count := 0

  for item in items do
    let current := if item.isOfKind `Lean.Parser.Term.doSeqItem then item[0] else item

    if current.isAtom || current.isNone then continue

    let pos ← startOf current
    let last ← endOf previous
    let adjacent := !previous.isMissing && last.line + 1 == pos.line
    count := if binding current then (if adjacent then count + 1 else 1) else 0

    if adjacent then
      if let some rule := spacingRule previous current then
        report pos rule

      if count > 1 then
        fact pos <| json% {"kind":"spacing","declarations":$count,"adjacent":false}

    previous := current

def between (before after : Syntax) : Scan Unit := do
  if !declaration before || !declaration after then return

  let position ← startOf after
  let last ← endOf before
  let lines := (← read).lines
  let gap := lines.extract last.line (position.line - 1)

  if last.line < position.line && !gap.any (·.trimAscii.isEmpty) then
    fact ⟨last.line+1, 0⟩ <| json% {"kind":"spacing","declarations":0,"adjacent":true}

def checkGap (previous first : Nat) : Scan Unit := do
  let lines := (← read).lines

  if first > previous + 2 then
    let gap := lines.extract previous (first - 1)

    if gap.all (·.trimAscii.isEmpty) then
      for line in [previous+2:first] do
        report ⟨line,0⟩ "spacing/excessiveBlankLines"

-- トークン間の空白だけを見る。文字列・コメント内の空行は値の一部として保つ。
partial def blankLines (node : Syntax) (previous : Nat) : Scan Nat := do
  if node.isAtom || node.isIdent then
    let first := (← startOf node).line
    let last := (← endOf node).line
    checkGap previous first

    return last

  let mut cursor := previous

  for child in node.getArgs do
    cursor ← blankLines child cursor

  return cursor

end Inspect
