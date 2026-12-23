import facts.subject

private def vagueNames := [
  "data", "state", "obj", "tmp", "temp", "foo",
  "bar", "baz", "val", "res", "arr", "str"
]

private def vague (identifier : IdentifierInfo) : Bool :=
  let name := identifier.name
  let shortName := identifier.single && name.length == 1

  vagueNames.contains name || (shortName && name != "x" && name != "y")

def vagueName : Rule :=
  ⟨"naming/vagueName", "役割を表す具体的な名前を付けてください。",
    selectFacts fun
      | .identifier identifier => vague identifier
      | _ => false⟩

theorem coordinates_exempt (name : String) (axis : name = "x" ∨ name = "y")
    (single : Bool) (id : Nat) :
    vagueName.run #[⟨id, .identifier ⟨name, single⟩⟩] = #[] := by
  rcases axis with rfl | rfl <;> simp only [vagueName, vague, vagueNames, List.contains_eq_mem,
      List.mem_cons, List.not_mem_nil, or_false, Bool.decide_or, selectFacts, List.size_toArray,
      List.length_cons, List.length_nil, Nat.zero_add, List.filterMap_toArray', String.reduceEq,
      decide_false, Bool.or_self, bne_self_eq_false, Bool.and_false, String.reduceBNe,
      Bool.and_true, Bool.false_eq_true, ↓reduceIte, List.filterMap_cons_none, List.filterMap_nil]
