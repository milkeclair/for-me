import { expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { goProject } from "./project";

const { project, source, config, cwd, run } = goProject();
const timeout = 30000;

test(
	"Goのテストと補助関数を比較し、異なるリテラルや本番側の一致は除外する",
	() => {
		writeFileSync(project, "module example.org/demo\n\ngo 1.23.0\n");
		writeFileSync(config, JSON.stringify({ go: { engines: ["analyzer"] } }));
		writeFileSync(
			source,
			`package main
func main() {}
func compute(input int) int {base:=input+1;total:=base*2;return total}
`,
		);
		writeFileSync(
			join(cwd, "copy_test.go"),
			`package main
import "testing"
func first(count int) int {start:=count+1;finish:=start*2;return finish}
func second(cost int) int {base:=cost+1;total:=base*2;return total}
func third(cost int) int {base:=cost+1;total:=base*3;return total}
func TestFirst(t *testing.T) {value:=first(1);expected:=4;if value!=expected{t.Fatal(value)}}
func TestSecond(t *testing.T) {got:=first(1);want:=4;if got!=want{t.Fatal(got)}}
func TestThird(t *testing.T) {got:=third(1);want:=4;if got!=want{t.Fatal(got)}}
`,
		);

		const result = run("check", "--json");
		const { diagnostics } = JSON.parse(result.stdout.toString());
		const matches = diagnostics.filter(
			(item: { rule: string }) =>
				item.rule === "functions/duplicateImplementation",
		);

		expect(
			matches.map((item: { file: string }) =>
				item.file.split(":").slice(0, 2).join(":"),
			),
		).toEqual(["copy_test.go:4", "copy_test.go:7"]);
	},
	timeout,
);
