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

type Fact struct {
	ID    int    `json:"id"`
	Kind  string `json:"kind"`
	File  string `json:"file"`
	Count int    `json:"count"`
	Details
}

type Details struct {
	Name string `json:"name,omitempty"`
	*Function
	*Shape
	*Edge
	*Spacing
	*Helper
	Boolean bool `json:"boolean,omitempty"`
}

type Function struct {
	Key        string `json:"key"`
	Signature  string `json:"signature,omitempty"`
	Wrapper    bool   `json:"wrapper,omitempty"`
	Statements int    `json:"statements"`
}

type Shape struct {
	Role   string `json:"role"`
	Unused int    `json:"unused,omitempty"`
}

type Edge struct {
	Source   string   `json:"source"`
	Target   string   `json:"target"`
	Groups   []string `json:"groups,omitempty"`
	External bool     `json:"external,omitempty"`
	Test     bool     `json:"test,omitempty"`
}

type Spacing struct {
	Adjacent bool `json:"adjacent,omitempty"`
	Insert   int  `json:"insert"`
}

type Helper struct {
	Consumers int `json:"consumers"`
	Merged    int `json:"merged"`
}

func (report *Report) Add(fact Fact) {
	fact.ID = len(report.Facts)
	report.Facts = append(report.Facts, fact)
}

func (report *Report) Error(issue Finding) {
	report.Findings = append(report.Findings, issue)
}
