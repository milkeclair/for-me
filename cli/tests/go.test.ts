import { afterAll, expect, test } from "bun:test";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "forme-go-"));
const project = join(cwd, "go.mod");
const config = join(cwd, "forme.json");
const source = join(cwd, "main.go");
const manifest = "module example.com/cli\n\ngo 1.27.5\n";

const timeout = 60_000;

afterAll(() => rmSync(cwd, { recursive: true, force: true }));

function run(...args: string[]) {
	return Bun.spawnSync(["node", resolve("dist/forme.js"), ...args], { cwd });
}

test("Go単独で導入し、選択した解析器だけを更新する", () => {
	writeFileSync(project, manifest);
	expect(run("add", "go/analyzer").exitCode).toBe(0);
	expect(run("update", "go").exitCode).toBe(0);
	expect(JSON.parse(readFileSync(config, "utf8")).go.engines).toEqual([
		"analyzer",
	]);
	expect(existsSync(join(cwd, "package.json"))).toBe(false);
	expect(run("check", "go/golangci-lint").exitCode).toBe(1);
});

test(
	"Goの診断を元の行に戻し、明示された場合だけ空行を追加する",
	() => {
		const code =
			'package main\n\nfunc main() { greet() }\nfunc greet() { println("ready") }\n';
		writeFileSync(project, manifest);
		writeFileSync(config, JSON.stringify({ go: { engines: ["analyzer"] } }));
		writeFileSync(source, code);
		const result = run("check");
		expect(result.stderr.toString()).toContain("spacing/betweenFunctions");
		expect(readFileSync(source, "utf8")).toBe(code);
		expect(run("add", "go").exitCode).toBe(0);
		const fixed = run("check", "go", "--write");
		expect(fixed.exitCode, fixed.stderr.toString()).toBe(0);
		expect(readFileSync(source, "utf8")).toContain("\n\nfunc greet");
		expect(run("check").exitCode).toBe(0);
		expect(readFileSync(project, "utf8")).toBe(manifest);
	},
	timeout,
);

test(
	"Goプロジェクト単位で共通診断の重大度を変更できる",
	() => {
		writeFileSync(project, manifest);
		const go = {
			projects: ["."],
			engines: ["analyzer"],
			rules: { naming: { wordCount: "info" } },
		};
		writeFileSync(config, JSON.stringify({ go }));
		writeFileSync(
			source,
			"package main\n\nfunc main() { oneTwoThreeFour() }\n\nfunc oneTwoThreeFour() {}\n",
		);
		const result = run("check", "go/analyzer");
		expect(result.stderr.toString()).toContain("info  naming/wordCount");
		const json = run("check", "go/analyzer", "--json");
		expect(json.exitCode).toBe(result.exitCode);
		expect(JSON.parse(json.stdout.toString()).diagnostics).toContainEqual(
			expect.objectContaining({
				language: "go",
				project: ".",
				level: "info",
				rule: "naming/wordCount",
			}),
		);
		expect(result.exitCode, result.stderr.toString()).toBe(0);
	},
	timeout,
);

test(
	"Goのモジュール公開は公開関数を到達可能にしない",
	() => {
		writeFileSync(project, manifest);
		const directory = join(cwd, "lib", "deep");
		mkdirSync(directory, { recursive: true });
		writeFileSync(
			join(directory, "api.go"),
			"package deep\n\nfunc Read() {}\n\nfunc Spare() {}\n",
		);
		writeFileSync(
			source,
			'package main\n\nimport "example.com/cli/lib/deep"\n\nfunc main() { deep.Read() }\n',
		);
		const go = { engines: ["analyzer"], modules: { public: ["lib/deep"] } };
		writeFileSync(config, JSON.stringify({ go }));
		const logs = run("check").stderr.toString();
		expect(logs).toContain("Spare");
		expect(logs).not.toContain("modules/privateImport");
	},
	timeout,
);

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

		function inspect(actions: object) {
			const go = {
				engines: ["analyzer"],
				modules: {
					boundaries: { actions: { why: "操作を切り替えるため", ...actions } },
				},
			};
			writeFileSync(config, JSON.stringify({ go }));

			return run("check", "--json").stdout.toString();
		}

		expect(inspect({})).toContain("kind と why");
		expect(inspect({ kind: "group" })).toContain("兄弟の抽象度");
		expect(inspect({ kind: "unit" })).not.toContain("modules/directoryLevel");
	},
	timeout,
);
