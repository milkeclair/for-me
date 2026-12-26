export interface Slot {
	file: string;
	target: string;
	shape: string;
	slot: string;
}

export interface Aggregation {
	location: string;
	paths: GenerationPath[];
	excluded?: string;
}

export interface GenerationPath {
	known?: { construction: boolean; sources: boolean; types: boolean };
	reason?: string;
	types: string[];
	sources: string[];
	constructed: number;
}

export interface SourceUnit {
	path: string;
	root: boolean;
	body: boolean;
	exports: { name: string; location: string }[];
	links: { owner: string; target: string; use: string; flow: string }[];
}

export interface Calls {
	nodes: {
		location: string;
		name: string;
		receiver: string;
		visible: boolean;
	}[];
	links: { owner: string; target: string; use: string; direct: boolean }[];
}

export interface Inventory {
	files: string[];
	scope: { calls?: Calls; roots: string[]; tests: SourceUnit[] };
	edges: { source: string; target: string; runtime: boolean }[];
	slots: Slot[];
	aggregates: Aggregation[];
}
