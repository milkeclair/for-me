import { expect, test } from "bun:test";
import type { Module } from "../../engines/compiler/graph/build";
import { traverse } from "../../engines/compiler/graph/traverse";

const dependency = (
	target: string,
): Pick<Module, "edges" | "exports" | "packages"> => {
	return {
		edges: [{ target, names: ["read"] }],
		exports: ["read", "write"],
		packages: new Set(),
	};
};

test("入口から到達する循環だけをたどり、参照された名前を残す", () => {
	const modules = new Map([
		["entry", dependency("helper")],
		["helper", dependency("entry")],
		["orphan", dependency("other")],
		["other", dependency("orphan")],
	]);

	const { reachable, references } = traverse(modules, new Set(["entry"]));

	expect([...reachable]).toEqual(["entry", "helper"]);
	expect([...(references.get("helper") ?? [])]).toEqual(["read"]);
});
