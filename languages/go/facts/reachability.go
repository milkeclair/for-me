package facts

type Reachability struct {
	Production bool `json:"production"`
	Tests      bool `json:"tests"`
}

type PackageUsage struct {
	Origin
	Name    string       `json:"name"`
	Imports Reachability `json:"imports"`
}

func (PackageUsage) kind() string { return "packageUsage" }

type FunctionUsage struct {
	Origin
	Name     string       `json:"name"`
	Owner    Reachability `json:"owner"`
	Calls    Reachability `json:"calls"`
	Exported bool         `json:"exported"`
}

func (FunctionUsage) kind() string { return "functionUsage" }
