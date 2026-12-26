import { expect, test } from "bun:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { goProject } from "./project";

const { cwd, project, config, source, run } = goProject();
const manifest = "module example.com/cli\n\ngo 1.27.5\n";

const timeout = 60_000;

test(
	"Goの副作用importでも公開された親パッケージへの依存を検出する",
	() => {
		const directory = join(cwd, "parent", "child");
		mkdirSync(directory, { recursive: true });
		writeFileSync(project, manifest);
		writeFileSync(join(cwd, "parent", "entry.go"), "package parent\n");
		writeFileSync(
			join(directory, "init.go"),
			'package child\n\nimport _ "example.com/cli/parent"\n',
		);
		writeFileSync(
			source,
			'package main\nimport _ "example.com/cli/parent/child"\nfunc main(){}',
		);
		const go = {
			engines: ["analyzer"],
			modules: { public: ["parent", "parent/child"] },
		};
		writeFileSync(config, JSON.stringify({ go }));

		const result = run("check", "--json");
		const { diagnostics } = JSON.parse(result.stdout.toString());

		expect(result.exitCode).toBe(1);
		expect(diagnostics).toContainEqual(
			expect.objectContaining({
				language: "go",
				file: "parent/child/init.go:3:8",
				rule: "modules/noAncestorImport",
				level: "error",
				message: expect.stringContaining("parent"),
				why: expect.stringContaining("上位"),
			}),
		);
	},
	timeout,
);

test(
	"Goでも異なるパッケージの選択と兄弟の分類を検証する",
	() => {
		writeFileSync(project, manifest);

		for (const path of ["actions/build", "actions/deploy", "client"]) {
			mkdirSync(join(cwd, path), { recursive: true });
			const name = path.split("/").at(-1);
			writeFileSync(
				join(cwd, path, "run.go"),
				`package ${name}\nfunc Run()int{return 1}`,
			);
		}

		writeFileSync(
			join(cwd, "actions", "run.go"),
			`package actions
import ("example.com/cli/actions/build";"example.com/cli/actions/deploy")
func Run(key string)int{
 switch key{case "a":return build.Run();case "b":return deploy.Run()}
 return 0
}`,
		);
		writeFileSync(
			source,
			`package main
import ("example.com/cli/actions";"example.com/cli/client")
func main(){println(actions.Run("a"),client.Run())}`,
		);

		const inspect = (actions: object) => {
			const go = {
				engines: ["analyzer"],
				modules: {
					boundaries: { actions: { why: "操作を切り替えるため", ...actions } },
				},
			};
			writeFileSync(config, JSON.stringify({ go }));

			return run("check", "--json").stdout.toString();
		};

		expect(inspect({})).toContain("kind と why");
		expect(inspect({ kind: "group" })).toContain("兄弟の抽象度");
		expect(inspect({ kind: "unit" })).not.toContain("modules/directoryLevel");
	},
	timeout,
);
