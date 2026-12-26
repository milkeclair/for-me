import rules.organization.graph

namespace Organization

private def limit := 10

def directoryWidth : Policy :=
  ⟨"modules/directoryWidth", "ディレクトリ直下の実装ファイル数が上限を超えています。",
    fun ctx => inFolders ctx.graph.directories fun dir files =>
      if files.size > limit then
        #[⟨dir, s!"直下の実装ファイルは{files.size}件です。上限は{limit}件です。",
          json% {"count":$(files.size), "limit":$limit}⟩]
      else #[]⟩

end Organization
