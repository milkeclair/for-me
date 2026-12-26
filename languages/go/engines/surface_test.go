package engines

import (
	"os"
	"path/filepath"
	"slices"
	"testing"

	"github.com/milkeclair/forme/languages/go/config"
	"github.com/milkeclair/forme/languages/go/facts"
)

func TestSurface(t *testing.T) {
	createModule(t, map[string]string{
		"main.go": `package main
import (
 first "example.org/sample/first"
 second "example.org/sample/second"
)
func main(){
 first.Run()
 other:=second.Run
 other()
}
`,
		"main_test.go": `package main
import first "example.org/sample/first"
func Example(){first.Run()}
`,
		"ignore.go": `package main
import second "example.org/sample/second"
func Generated(){second.Run()}
`,
	})

	createLibraries(t)

	report, err := Run(config.Settings{
		ModuleExports: []string{"second"},
		Generated:     []string{"ignore.go"},
	})
	if err != nil {
		t.Fatal(err)
	}

	want := []facts.PublicFunction{
		{Name: "Run", Location: "first/job.go:2:6", Users: []string{"main.go:7:8"}},
		{Name: "Run", Location: "second/job.go:2:6", Entry: true, Users: []string{"main.go:8:16"}},
	}

	actual := report.Surface.Functions

	if !slices.EqualFunc(actual, want, matchFunction) {
		t.Fatalf("unexpected functions: %v", actual)
	}

	if report.Surface.Selectors == nil || len(report.Surface.Selectors) != 0 {
		t.Fatal(report.Surface.Selectors)
	}
}

func createLibraries(t *testing.T) {
	t.Helper()

	for _, dir := range []string{"first", "second"} {
		if err := os.Mkdir(dir, 0o700); err != nil {
			t.Fatal(err)
		}

		source := []byte(`package lib
func Run(){}
type Record struct{}
func(Record) Run(){}
func private(){}
`)
		if err := os.WriteFile(filepath.Join(dir, "job.go"), source, 0o600); err != nil {
			t.Fatal(err)
		}
	}
}

func matchFunction(got *facts.PublicFunction, want facts.PublicFunction) bool {
	return got.Name == want.Name && got.Location == want.Location &&
		got.Entry == want.Entry && slices.Equal(got.Users, want.Users)
}

func TestSelectorTypes(t *testing.T) {
	createModule(t, map[string]string{
		"api.go": "package sample\nfunc Unused(){}\n",
		"handler.go": `package sample
import (
 first "example.org/sample/first"
 second "example.org/sample/second"
)
func Dispatch(input string){choices[input]()}
func Resolve(option string)func(){
 switch option {
 case "a":return second.Run
 case "b":return first.Run
 default:panic(option)
 }
}
`,
		"registry.go": `package sample
import (
 first "example.org/sample/first"
 second "example.org/sample/second"
)
var choices = map[string]func(){"a":first.Run,"b":second.Run}
`,
	})

	createLibraries(t)

	report, err := Run(config.Settings{PublicEntries: []string{"."}})
	if err != nil {
		t.Fatal(err)
	}

	const first, second = "first/job.go:2:6", "second/job.go:2:6"

	expected := [][]string{{first, second}, {second, first}}

	if !slices.EqualFunc(report.Surface.Selectors, expected, slices.Equal[[]string]) {
		t.Fatal(report.Surface.Selectors)
	}

	unused := report.Surface.Functions[0]

	if unused.Name != "Unused" || !unused.Entry || unused.Users == nil || len(unused.Users) != 0 {
		t.Fatal(unused)
	}
}

func TestUncertainSelectors(t *testing.T) {
	createModule(t, map[string]string{
		"main.go": `package main
func Login(){}
func Logout(){}
func main(){
 Login()
 Logout()
 dispatch("a")
}
func dispatch(key string){
 changed:=map[string]func(){"a":Login,"b":Logout}
 changed["a"]=Logout
 changed[key]()
 duplicate:=map[string]func(){"a":Login,"b":Login}
 duplicate[key]()
 partial:=map[string]func(){"a":Login,"b":Logout,"c":func(){}}
 partial[key]()
 fixed:=map[string]func(){"a":Login,"b":Logout}
 fixed["a"]()
}
`,
	})

	report, err := Run(config.Settings{})
	if err != nil {
		t.Fatal(err)
	}

	if len(report.Surface.Selectors) > 0 {
		t.Fatal(report.Surface.Selectors)
	}
}
