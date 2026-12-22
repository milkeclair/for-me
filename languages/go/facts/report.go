package facts

type Finding struct {
	File    string `json:"file"`
	Rule    string `json:"rule"`
	Message string `json:"message"`
}

type Report struct {
	Facts    []Fact    `json:"facts"`
	Findings []Finding `json:"findings"`
}

type Fact interface {
	kind() string
	Position() *Origin
}

type Origin struct {
	ID   int    `json:"id"`
	Kind string `json:"kind"`
	File string `json:"file"`
}

func (origin *Origin) Position() *Origin { return origin }

func (report *Report) AddFact(location string, fact Fact) {
	// Lean の判定結果は配列内の ID で元の診断位置に結び付ける。
	*fact.Position() = Origin{ID: len(report.Facts), Kind: fact.kind(), File: location}
	report.Facts = append(report.Facts, fact)
}

func (report *Report) AddFinding(issue Finding) {
	report.Findings = append(report.Findings, issue)
}
