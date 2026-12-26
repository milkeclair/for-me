package engines

import (
	"maps"
	"os"
	"testing"

	"github.com/milkeclair/forme/languages/go/config"
	"github.com/milkeclair/forme/languages/go/facts"
)

func TestCallbackFields(t *testing.T) {
	createModule(t, map[string]string{
		"main.go": `package main
import (
 "net/http"
 "net/http/httputil"
)

type options struct { Handler func(int,int,int) }

func handle(w http.ResponseWriter, r *http.Request, err error) {}

func main() {
 proxy:=httputil.ReverseProxy{ErrorHandler:func(w http.ResponseWriter, r *http.Request, err error){}}
 proxy.ErrorHandler=handle
 _=options{Handler:func(x,y,z int){}}
 _=proxy
}
`,
	})

	report, err := Run(config.Settings{})
	if err != nil {
		t.Fatal(err)
	}

	counts := map[bool]int{}

	for _, item := range report.Facts {
		if fn, ok := item.(*facts.Function); ok && fn.Parameters == 3 {
			counts[fn.HasFixedParameters]++
		}
	}

	if !maps.Equal(counts, map[bool]int{true: 2, false: 1}) {
		t.Fatal(counts)
	}
}

func TestRegisteredMethods(t *testing.T) {
	createModule(t, map[string]string{
		"service.go": `package main
import "github.com/godbus/dbus/v5"
type Server struct{}
type Local struct{}
func (Server) Start(sender dbus.Sender, path string, flags uint32) *dbus.Error {return nil}
func (Server) Other(x,y,z int) error {return nil}
func (Local) Start(sender dbus.Sender, path string, flags uint32) *dbus.Error {return nil}
func ordinary(x,y,z int) {}
`,
		"main.go": `package main
import "github.com/godbus/dbus/v5"
func main(){
 var conn dbus.Conn
 server:=Server{}
 conn.ExportWithMap(server,map[string]string{"Other":"Name"},"/","org.example")
}
`,
	})
	installContract(t)

	report, err := Run(config.Settings{})
	if err != nil {
		t.Fatal(err)
	}

	fixed := map[string]bool{}

	for _, item := range report.Facts {
		if fn, ok := item.(*facts.Function); ok && fn.Parameters == 3 {
			fixed[fn.Key] = fn.HasFixedParameters
		}
	}

	const pkg = "example.org/sample"

	expected := map[string]bool{
		"(" + pkg + ".Server).Start#0": true,
		"(" + pkg + ".Server).Other#0": false,
		"(" + pkg + ".Local).Start#0":  false,
		pkg + ".ordinary#0":            false,
	}

	if !maps.Equal(fixed, expected) {
		t.Fatal(fixed)
	}
}

func installContract(t *testing.T) {
	t.Helper()

	if err := os.Mkdir("dbus", 0o700); err != nil {
		t.Fatal(err)
	}

	// テスト中にネットワークや実際のバスを必要としないよう、公開シグネチャを用意する。
	files := map[string]string{
		"go.mod": `module example.org/sample

go 1.27.0

require github.com/godbus/dbus/v5 v5.2.2
replace github.com/godbus/dbus/v5 => ./dbus
`,
		"dbus/go.mod": "module github.com/godbus/dbus/v5\n\ngo 1.27.0\n",
		"dbus/export.go": `package dbus
type Conn struct{}
type Error struct{}
type Sender string
type ObjectPath string
func (*Conn) ExportWithMap(v any, mapping map[string]string, path ObjectPath, iface string) error {return nil}
`,
	}

	for name, source := range files {
		if err := os.WriteFile(name, []byte(source), 0o600); err != nil {
			t.Fatal(err)
		}
	}
}
