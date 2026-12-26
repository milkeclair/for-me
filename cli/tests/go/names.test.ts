import { expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { goProject } from "./project";

const { project, source, cwd, config, run } = goProject();
const timeout = 30000;

test(
	"短い変数は使用距離に関係なく検査し、テスト引数は型と名前の組で識別する",
	() => {
		writeFileSync(project, "module example.org/names\n\ngo 1.23.0\n");
		writeFileSync(config, JSON.stringify({ go: { engines: ["analyzer"] } }));
		writeFileSync(
			source,
			`package main
func main() {}
func pair[T comparable](x,y T) bool {return x==y}
func short(q int)int{return q}
`,
		);
		writeFileSync(
			join(cwd, "names_test.go"),
			`package main
import check "testing"
func TestNames(t *check.T){t.Helper()}
func load(t int)int{return t}
func wrong(b *check.T){b.Helper()}
func helpers(b *check.B,f *check.F){b.Helper();f.Helper()}
func copyTest(t *check.T){q:=t;q.Helper()}
`,
		);

		const result = run("check", "--json");
		const { diagnostics } = JSON.parse(result.stdout.toString());
		const names = diagnostics.filter(
			(item: { rule: string }) => item.rule === "naming/vagueName",
		);

		expect(names.map((item: { file: string }) => item.file).sort()).toEqual([
			"main.go:4:12",
			"names_test.go:4:11",
			"names_test.go:5:12",
			"names_test.go:7:27",
		]);
	},
	timeout,
);
