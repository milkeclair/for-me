package facts

type Inventory struct {
	Files      []string      `json:"files"`
	Roots      []string      `json:"roots"`
	Edges      []Edge        `json:"edges"`
	Slots      []Slot        `json:"slots"`
	Aggregates []Aggregation `json:"aggregates"`
}

type Edge struct {
	Source  string `json:"source"`
	Target  string `json:"target"`
	Runtime bool   `json:"runtime"`
}

type Slot struct {
	File   string `json:"file"`
	Target string `json:"target"`
	Shape  string `json:"shape"`
	Slot   string `json:"slot"`
}

type Aggregation struct {
	Location    string   `json:"location"`
	Closed      bool     `json:"closed"`
	Types       []string `json:"types"`
	Sources     []string `json:"sources"`
	Constructed int      `json:"constructed"`
}
