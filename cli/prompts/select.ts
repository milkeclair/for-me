import { stdin, stdout } from "node:process";
import { emitKeypressEvents, type Key } from "node:readline";

const github = ["github/pr", "github/issue"];
const rows = [
	{ title: "GitHub", items: github },
	{ title: "  PR テンプレート", items: ["github/pr"] },
	{ title: "  Issue テンプレート", items: ["github/issue"] },
	{ title: "TypeScript", items: ["typescript/biome", "typescript/compiler"] },
	{ title: "  Biome", items: ["typescript/biome"] },
	{ title: "  Compiler", items: ["typescript/compiler"] },
	{ title: "Go", items: ["go/golangci-lint", "go/analyzer"] },
	{ title: "  golangci-lint", items: ["go/golangci-lint"] },
	{ title: "  Analyzer", items: ["go/analyzer"] },
];

function toggle(items: string[], selected: Set<string>) {
	const remove = items.every((item) => selected.has(item));

	for (const item of items) {
		if (remove) {
			selected.delete(item);
		} else {
			selected.add(item);
		}
	}
}

function mark(items: string[], selected: Set<string>) {
	if (items.every((item) => selected.has(item))) {
		return "◉";
	}

	return items.some((item) => selected.has(item)) ? "◐" : "◯";
}

function draw(cursor: number, selected: Set<string>) {
	const lines = rows.map(({ title, items }, index) => {
		return `${cursor === index ? "❯" : " "} ${mark(items, selected)} ${title}`;
	});

	stdout.write(lines.join("\n"));
}

export function select() {
	if (!stdin.isTTY || !stdout.isTTY) {
		throw Error(
			"対話端末で forme を実行するか、forme add で対象を指定してください。",
		);
	}

	const selected = new Set(github);
	const pointer = { index: 0 };
	stdout.write("↑↓ 移動  Space 選択  Enter 実行  Esc 中止\n");
	draw(pointer.index, selected);
	emitKeypressEvents(stdin);
	stdin.setRawMode(true);
	stdin.resume();

	return new Promise<string[]>((resolve) => {
		function press(_input: string, key: Key) {
			const items = rows[pointer.index].items;

			if (
				key.name === "return" ||
				key.name === "escape" ||
				(key.ctrl && key.name === "c")
			) {
				stdin.off("keypress", press);
				stdin.setRawMode(false);
				stdin.pause();
				stdout.write("\n");
				resolve(key.name === "return" ? [...selected] : []);

				return;
			}

			if (key.name === "space") {
				toggle(items, selected);
			}

			const offset = Number(key.name === "down") - Number(key.name === "up");
			pointer.index = (pointer.index + offset + rows.length) % rows.length;
			stdout.moveCursor(0, 1 - rows.length);
			stdout.cursorTo(0);
			draw(pointer.index, selected);
		}

		stdin.on("keypress", press);
	});
}
