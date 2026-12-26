import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stripVTControlCharacters as plain } from "node:util";

const interact = async (
	keys: string,
	verify: (output: string, cwd: string) => void,
) => {
	const cwd = mkdtempSync(join(tmpdir(), "forme-prompt-"));
	const session = { output: "", sent: false };
	const decoder = new TextDecoder();

	const terminal: Bun.TerminalOptions = { cols: 40 };
	terminal.data = (pty, bytes) => {
		session.output += decoder.decode(bytes, { stream: true });

		if (!session.sent && session.output.includes("Esc 中止")) {
			session.sent = true;
			pty.write(keys);
		}
	};

	const child = Bun.spawn(["node", resolve("dist/forme.js")], {
		cwd,
		env: { ...process.env, NO_COLOR: "1" },
		terminal,
	});

	try {
		expect(await child.exited).toBe(0);
		expect(session.output).toContain("\x1b[?25l");
		expect(session.output).toContain("\x1b[?25h");
		verify(plain(session.output), cwd);
	} finally {
		child.terminal?.close();
		rmSync(cwd, { recursive: true, force: true });
	}
};

test("子項目を外すと親は部分選択になり、残ったテンプレートだけを配置する", async () => {
	await interact("\x1b[B \r", (output, cwd) => {
		expect(output).toContain("❯ [x] GitHub");
		expect(output).toContain("[-] GitHub");
		expect(output).toContain("[ ] PR テンプレート");
		expect(existsSync(join(cwd, ".github/pull_request_template.md"))).toBe(
			false,
		);
		expect(existsSync(join(cwd, ".github/ISSUE_TEMPLATE/bug.yml"))).toBe(true);
	});
});

test.each(["\x1b", "\x03"])(
	"中止時はカーソルを戻し、何も配置しない (%j)",
	async (key) => {
		await interact(key, (_output, cwd) => {
			expect(existsSync(join(cwd, ".github"))).toBe(false);
		});
	},
);
