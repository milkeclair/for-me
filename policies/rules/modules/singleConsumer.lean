import facts.tree
import rules.files.lineCount

private def maxHelperLines := 20
private def maxStatements := 3

private def sameOwner (scope : HelperScope) : Bool := Id.run do
  if scope.groups.isEmpty then return true

  let source := directoryOf scope.file
  let target := directoryOf scope.consumer
  let some group := boundary scope.groups source | return false
  let owner := source.take (group.length + 1)

  -- 公開入口の統合や、別のモジュールへの移動は提案しない。
  return source != owner && owner.isPrefixOf target && boundary scope.groups target == some group

private def canMerge (helper : Helper) : Bool :=
  helper.scope.all sameOwner &&
  helper.consumers == 1 &&
  helper.lines <= maxHelperLines &&
  helper.statements <= maxStatements &&
  helper.merged <= fileLineLimit

def singleConsumer : Rule :=
  ⟨"modules/singleConsumer", "小さな専用ヘルパーは唯一の利用元にまとめてください。",
    selectFacts fun
      | .helper helper => canMerge helper
      | _ => false⟩

theorem merge_respects_line_limit (helper : Helper) (allowed : canMerge helper = true)
    (id : Nat) : lineCount.run #[⟨id, .file ⟨helper.merged⟩⟩] = #[] := by
  simp [canMerge] at allowed
  simp [lineCount, selectFacts]
  exact allowed.2
