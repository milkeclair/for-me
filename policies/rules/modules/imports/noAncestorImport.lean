import facts.tree

-- ディレクトリ単位で比較し、auth と author のような前方一致を除く。
def importsAncestor (source target : Directory) : Bool :=
  target.length < source.length && target.isPrefixOf source

def noAncestorImport : Rule :=
  ⟨"modules/noAncestorImport", "親・祖先ディレクトリへの依存です。",
    selectFacts fun
      | .dependency edge =>
        !edge.sourceGenerated && importsAncestor (parts edge.path.source) (parts edge.path.target)

      | _ => false⟩

theorem ancestor_iff (source target : Directory) :
    importsAncestor source target = true ↔
      ∃ suffix : Directory, suffix ≠ [] ∧ source = target ++ suffix := by
  simp only [importsAncestor, Bool.and_eq_true, decide_eq_true_eq, List.isPrefixOf_iff_prefix]
  constructor
  · rintro ⟨longer, prefixPath⟩
    obtain ⟨suffix, path⟩ := prefixPath
    have nonempty : suffix ≠ [] := by
      intro empty
      rw [empty, List.append_nil] at path
      rw [path] at longer

      exact Nat.lt_irrefl _ longer

    exact ⟨suffix, nonempty, path.symm⟩

  · rintro ⟨suffix, nonempty, rfl⟩
    have longer : target.length < (target ++ suffix).length := by
      rw [List.length_append]
      apply Nat.lt_add_of_pos_right

      exact List.length_pos_iff.mpr nonempty

    exact ⟨longer, List.prefix_append target suffix⟩

theorem ancestor_report (edge : Dependency) (id : Nat) (authored : edge.sourceGenerated = false) :
    id ∈ noAncestorImport.run #[⟨id, .dependency edge⟩] ↔
      ∃ suffix : Directory, suffix ≠ [] ∧ parts edge.path.source = parts edge.path.target ++ suffix := by
  simp only [noAncestorImport, selected_iff, List.mem_toArray, List.mem_cons, List.not_mem_nil,
      or_false, exists_eq_left, authored, Bool.not_false, Bool.true_and, and_true, ne_eq]

  exact ancestor_iff _ _
