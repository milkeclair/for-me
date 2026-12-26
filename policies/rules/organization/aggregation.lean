import rules.organization.graph

namespace Organization

private def mixed (item : Aggregation) : Bool :=
  item.closed && item.constructed > 0 && item.sources.eraseDups.length >= 2 &&
    item.types.eraseDups.length == 1

def mixedAggregation : Policy :=
  ⟨"functions/mixedAggregation", "集約処理に個別の要素の生成が混在しています。",
    fun ctx => ctx.input.aggregates.filterMap fun item => do
      guard (mixed item)
      let count := item.sources.eraseDups.length

      return ⟨item.location, s!"{count}つの関数の結果を集約しながら、{item.constructed}件の要素を直接計算しています。",
        json% {"producers":$(item.sources.eraseDups),"constructed":$(item.constructed)}⟩⟩

theorem incomplete_skipped (item : Aggregation) (unknown : item.closed = false) :
    mixed item = false := by
  simp only [mixed, unknown, Bool.false_and]

end Organization
