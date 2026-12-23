type FunctionInfo = {
	kind: "function";
	key: string;
	parameters: number;
	statements: number;
	signature: string;
	wrapper: boolean;
};

type Dependency = {
	kind: "import";
	source: string;
	target: string;
	groups: string[];
	targetEntry: boolean;
	test: boolean;
	typeOnly: boolean;
};

type Helper = {
	kind: "helper";
	lines: number;
	statements: number;
	consumers: number;
	merged: number;
};

type ShapeRole = "model" | "input" | "output" | "usage";

type Subject =
	| { kind: "identifier"; name: string; single: boolean }
	| { kind: "file"; lines: number }
	| FunctionInfo
	| { kind: "call"; arguments: number; boolean: boolean }
	| { kind: "spacing"; declarations: number; adjacent: boolean }
	| { kind: "shape"; properties: number; unused: number; role: ShapeRole }
	| { kind: "forward"; source: string; target: string; properties: number }
	| Dependency
	| Helper;

export interface Fact {
	file: string;
	insert?: number;
	subject: Subject;
}
