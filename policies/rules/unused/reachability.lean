import facts.subject

inductive Usage where
  | production | tests | unreachable
  deriving DecidableEq

def usage (paths : Reachability) : Usage :=
  if paths.production then .production
  else if paths.tests then .tests
  else .unreachable

inductive FunctionIssue where
  | unused | testOnly
  deriving DecidableEq

-- パッケージごと未使用なら、配下の各関数を重ねて報告しない。
def functionIssue (info : FunctionUsage) : Option FunctionIssue :=
  match usage info.owner, usage info.calls with
  | .unreachable, _ => none
  | .production, .tests => some .testOnly
  | _, .unreachable => if info.exported then some .unused else none
  | _, _ => none

def unusedPackages : Rule :=
  ⟨"unused/packages", "に到達する入口がありません。",
    selectFacts fun
      | .packageUsage info => usage info.imports == .unreachable
      | _ => false⟩

def unusedFunctions : Rule :=
  ⟨"unused/functions", "に到達する呼び出しがありません。",
    selectFacts fun
      | .functionUsage info => functionIssue info == some .unused
      | _ => false⟩

def testOnly : Rule :=
  ⟨"unused/testOnly", "はテストからのみ使われています。",
    selectFacts fun
      | .functionUsage info => functionIssue info == some .testOnly
      | _ => false⟩

theorem test_import_preserved (info : PackageUsage) (used : info.imports.tests = true)
    (id : Nat) : unusedPackages.run #[⟨id, .packageUsage info⟩] = #[] := by
  cases production : info.imports.production <;>
    simp only [unusedPackages, usage, selectFacts, List.size_toArray, List.length_cons,
        List.length_nil, Nat.zero_add, List.filterMap_toArray', production, Bool.false_eq_true,
        ↓reduceIte, used, beq_iff_eq, reduceCtorEq, List.filterMap_cons_none, List.filterMap_nil]

theorem test_support_preserved (info : FunctionUsage)
    (support : usage info.owner = .tests) (used : info.calls.tests = true) :
    functionIssue info = none := by
  rw [functionIssue, support]
  cases production : info.calls.production <;> simp only [usage, production, Bool.false_eq_true,
      ↓reduceIte, used]

theorem orphan_in_support (info : FunctionUsage) (support : usage info.owner = .tests)
    (orphan : usage info.calls = .unreachable) (exported : info.exported = true) :
    functionIssue info = some .unused := by
  rw [functionIssue, support, orphan]
  simp only [exported, ↓reduceIte]

theorem test_only_in_production (info : FunctionUsage)
    (production : usage info.owner = .production) (tested : usage info.calls = .tests) :
    functionIssue info = some .testOnly := by
  rw [functionIssue, production, tested]
