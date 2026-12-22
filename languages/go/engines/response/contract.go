package response

import "golang.org/x/tools/go/ssa"

func isNil(value ssa.Value) bool {
	constant, ok := value.(*ssa.Const)

	return ok && constant.IsNil()
}

// 異常系テストが応答を受け取った時点で必ず失敗する場合に限定する。
func failsTest(block *ssa.BasicBlock) bool {
	for _, instruction := range block.Instrs {
		call, ok := instruction.(*ssa.Call)
		if !ok {
			continue
		}

		target := call.Common().StaticCallee()
		if target == nil || target.Pkg == nil || target.Pkg.Pkg.Path() != "testing" {
			return false
		}

		switch target.Name() {
		case "Fatal", "Fatalf", "FailNow":
			return true
		}
	}

	return false
}

func errorExcludesBody(result, failure *ssa.Extract) bool {
	call, ok := result.Tuple.(*ssa.Call)
	if !ok {
		return false
	}

	return contracts{}.safeErrors(call.Common().StaticCallee(), failure.Index)
}

// 独自関数は error と開いた応答を同時に返せる。呼び出し側の err 判定だけでは除外しない。
type contracts map[*ssa.Function]bool

func (seen contracts) safeErrors(function *ssa.Function, index int) bool {
	if function == nil || seen[function] {
		return false
	}

	if function.Pkg != nil && function.Pkg.Pkg.Path() == "net/http" {
		switch function.Name() {
		case "Get", "Head", "Post", "PostForm", "Do":
			return true
		}
	}

	if len(function.Blocks) == 0 {
		return false
	}

	seen[function] = true
	defer delete(seen, function)

	for _, block := range function.Blocks {
		last := block.Instrs[len(block.Instrs)-1]
		if ret, ok := last.(*ssa.Return); ok && !seen.safeReturn(ret, index) {
			return false
		}
	}

	return true
}

func (seen contracts) safeReturn(ret *ssa.Return, index int) bool {
	if isNil(ret.Results[0]) || isNil(ret.Results[index]) {
		return true
	}

	result, hasResponse := ret.Results[0].(*ssa.Extract)

	failure, hasError := ret.Results[index].(*ssa.Extract)
	if !hasResponse || !hasError || result.Index != 0 || result.Tuple != failure.Tuple {
		return false
	}

	call, ok := result.Tuple.(*ssa.Call)

	return ok && seen.safeErrors(call.Common().StaticCallee(), failure.Index)
}
