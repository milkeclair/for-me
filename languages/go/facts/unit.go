package facts

type SourceUnit struct {
	Path    string    `json:"path"`
	Root    bool      `json:"root"`
	Body    bool      `json:"body"`
	Exports []Binding `json:"exports"`
	Links   []Link    `json:"links"`
}

type Binding struct {
	Name     string `json:"name"`
	Location string `json:"location"`
}

type Link struct {
	Flow   string `json:"flow"`
	Owner  string `json:"owner"`
	Target string `json:"target"`
	Use    string `json:"use"`
}
