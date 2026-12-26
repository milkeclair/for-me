import { expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { goProject } from "./project";

const { cwd, project, source, config, run } = goProject();
const timeout = 30000;

test(
	"Goの型引数付き呼び出しを追い、同じ受け手と相互再帰を区別する",
	() => {
		writeFileSync(project, "module example.org/files\n\ngo 1.23.0\n");
		writeFileSync(config, JSON.stringify({ go: { engines: ["analyzer"] } }));
		writeFileSync(
			source,
			`package main
func main(){ middle[int](); bottom() }
func bottom(){}
func recurse(){ again() }
func finish(){ recurse() }
func read(){ store{}.load() }
func write(){ new(store).save() }
`,
		);
		writeFileSync(
			join(cwd, "steps.go"),
			`package main
func middle[T any](){ bottom() }
func again(){ finish() }
type store struct{}
func (store) load(){ decode() }
func (*store) save(){ encode() }
func decode(){}
func encode(){}
`,
		);

		const result = run("check", "--json");
		const { diagnostics } = JSON.parse(result.stdout.toString());
		const issues = diagnostics.filter((item: { rule: string }) =>
			item.rule.startsWith("files/mixed"),
		);

		expect(issues).toHaveLength(1);
		expect(issues[0]).toMatchObject({
			file: "main.go",
			rule: "files/mixedLevels",
		});
		expect(issues[0].message).toContain("main → middle → bottom");
	},
	timeout,
);
