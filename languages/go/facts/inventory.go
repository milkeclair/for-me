package facts

type InventoryScope struct {
	Calls Calls        `json:"calls"`
	Roots []string     `json:"roots"`
	Tests []SourceUnit `json:"tests"`
}

type Inventory struct {
	Files      []string       `json:"files"`
	Scope      InventoryScope `json:"scope"`
	Edges      []Edge         `json:"edges"`
	Slots      []Slot         `json:"slots"`
	Aggregates []Aggregation  `json:"aggregates"`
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
	Location string           `json:"location"`
	Paths    []GenerationPath `json:"paths"`
	Excluded string           `json:"excluded,omitempty"`
}

type Completeness struct {
	Construction bool `json:"construction"`
	Sources      bool `json:"sources"`
	Types        bool `json:"types"`
}

type GenerationPath struct {
	Known       *Completeness `json:"known,omitempty"`
	Reason      string        `json:"reason,omitempty"`
	Types       []string      `json:"types"`
	Sources     []string      `json:"sources"`
	Constructed int           `json:"constructed"`
}

type Calls struct {
	Nodes []Routine  `json:"nodes"`
	Links []CallSite `json:"links"`
}

type Routine struct {
	Location string `json:"location"`
	Name     string `json:"name"`
	Receiver string `json:"receiver"`
	Visible  bool   `json:"visible"`
}

type CallSite struct {
	Owner  string `json:"owner"`
	Target string `json:"target"`
	Use    string `json:"use"`
	Direct bool   `json:"direct"`
}
