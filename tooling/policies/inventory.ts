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
	reason?: string;
	types: string[];
	sources: string[];
	constructed: number;
}

export interface Inventory {
	files: string[];
	roots: string[];
	edges: { source: string; target: string; runtime: boolean }[];
	slots: Slot[];
	aggregates: Aggregation[];
}
