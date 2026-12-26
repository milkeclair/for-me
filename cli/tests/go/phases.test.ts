import { expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { goProject } from "./project";

const { cwd, project, source, config, run } = goProject();
const timeout = 30000;
const input = `package main

import "testing"

func TestDouble(t *testing.T) {
 value := 3
 result, err := double(value)
 if err != nil {
  t.Fatal(err)
 }
 if result != 6 {
  t.Fatal(result)
 }
 if result < 0 {
  t.Error(result)
 }
}
`;

test(
	"Goの実行結果に続くエラー処理を保ち、準備と検証を区切る",
	() => {
		const path = join(cwd, "main_test.go");
		writeFileSync(project, "module example.org/phases\n\ngo 1.23.0\n");
		writeFileSync(
			source,
			"package main\nfunc main(){}\nfunc double(n int)(int,error){return n+n,nil}\n",
		);
		writeFileSync(config, JSON.stringify({ go: { engines: ["analyzer"] } }));
		writeFileSync(path, input);
		const fixed = input
			.replace(" result,", "\n result,")
			.replace(" if result !=", "\n if result !=");

		const initial = run("check", "--json");
		const { diagnostics } = JSON.parse(initial.stdout.toString());

		expect(
			diagnostics.filter(
				(issue: { rule: string }) => issue.rule === "spacing/testPhases",
			),
		).toHaveLength(2);

		for (const pass of ["--write", "--write"]) {
			run("check", pass);
			expect(readFileSync(path, "utf8")).toBe(fixed);
		}
	},
	timeout,
);
