import { expect, test } from "bun:test";
import { version } from "./version";

const latest = "1.9.3";

test.each([
	["patch", "1.9.4"],
	["minor", "1.10.0"],
	["major", "2.0.0"],
])("%s の更新幅を適用する", (bump, expected) => {
	expect(version({ latest, bump })).toBe(expected);
});

test("custom では安定版の番号を直接指定できる", () => {
	expect(version({ latest, bump: "custom", custom: "1.10.5" })).toBe("1.10.5");
});

test.each([
	"",
	latest,
	"1.8.9",
	"v2.0.0",
	"2.0.0-rc.1",
	"2.0.01",
	"2.0.0\ninvalid",
])("custom の不正な値 %s を拒否する", (custom) => {
	expect(() => version({ latest, bump: "custom", custom })).toThrow();
});

test("自動採番と直接指定の併用を拒否する", () => {
	expect(() => version({ latest, bump: "patch", custom: "2.0.0" })).toThrow();
});
