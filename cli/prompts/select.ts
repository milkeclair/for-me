import { stdin, stdout } from "node:process";
import { emitKeypressEvents, type Key } from "node:readline";
import { styleText } from "node:util";

const github = ["github/pr", "github/issue"];
const rows = [
	{ title: "GitHub", items: github },
	{ title: "PR テンプレート", items: ["github/pr"] },
	{ title: "Issue テンプレート", items: ["github/issue"] },
	{ title: "TypeScript", items: ["typescript/biome", "typescript/compiler"] },
	{ title: "Biome", items: ["typescript/biome"] },
	{ title: "Compiler", items: ["typescript/compiler"] },
	{ title: "Go", items: ["go/golangci-lint", "go/analyzer"] },
	{ title: "golangci-lint", items: ["go/golangci-lint"] },
	{ title: "Analyzer", items: ["go/analyzer"] },
	{ title: "Lean", items: ["lean"] },
];

const toggle = (items: string[], selected: Set<string>) => {
	const remove = items.every((item) => selected.has(item));

	for (const item of items) {
		if (remove) {
			selected.delete(item);
		} else {
			selected.add(item);
		}
	}
};

const checkbox = (items: string[], selected: Set<string>) => {
	if (items.every((item) => selected.has(item))) {
		return styleText("green", "[x]");
	}

	return items.some((item) => selected.has(item))
		? styleText("green", "[-]")
		: "[ ]";
};

// 全角で表示される端末では、上下の矢印がそれぞれ2桁を使う。
const helpWidth = 46;
const hideCursor = "\x1b[?25l";
const showCursor = "\x1b[?25h";
const eraseToEnd = "\x1b[K";

const draw = (cursor: number, selected: Set<string>) => {
	const lines: string[] = [];

	for (const [index, { title, items }] of rows.entries()) {
		const isGroup = items.length > 1 || !items[0].includes("/");
		const focused = cursor === index;
		const pointer = focused ? styleText("cyan", "❯") : " ";
		const indent = isGroup ? "" : "    ";
		const label = isGroup ? styleText("bold", title) : title;

		if (isGroup) {
			lines.push("");
		}

		const text = focused ? styleText("cyan", label) : label;
		lines.push(`${pointer} ${indent}${checkbox(items, selected)} ${text}`);
	}

	const help = ["↑↓ 移動   Space 選択", "Enter 実行   Esc 中止"];
	const hints = stdout.columns < helpWidth ? help : [help.join("   ")];
	lines.push("", ...hints.map((line) => styleText("gray", line)));

	stdout.write(lines.join(`${eraseToEnd}\n`) + eraseToEnd);

	return lines.length;
};

const waitForSelection = (selected: Set<string>) => {
	const pointer = { index: 0, height: draw(0, selected) };

	return new Promise<string[]>((resolve) => {
		const press = (_input: string, key: Key) => {
			const items = rows[pointer.index].items;

			if (
				key.name === "return" ||
				key.name === "escape" ||
				(key.ctrl && key.name === "c")
			) {
				stdin.off("keypress", press);
				resolve(key.name === "return" ? [...selected] : []);

				return;
			}

			if (key.name === "space") {
				toggle(items, selected);
			}

			const offset = Number(key.name === "down") - Number(key.name === "up");
			pointer.index = (pointer.index + offset + rows.length) % rows.length;
			stdout.moveCursor(0, 1 - pointer.height);
			stdout.cursorTo(0);
			pointer.height = draw(pointer.index, selected);
		};

		stdin.on("keypress", press);
	});
};

export const select = async () => {
	if (!stdin.isTTY || !stdout.isTTY) {
		throw Error(
			"対話端末で forme を実行するか、forme add で対象を指定してください。",
		);
	}

	emitKeypressEvents(stdin);
	stdin.setRawMode(true);
	stdin.resume();

	try {
		stdout.write(hideCursor);

		return await waitForSelection(new Set(github));
	} finally {
		stdin.setRawMode(false);
		stdin.pause();
		stdout.write(`${showCursor}\n`);
	}
};
