interface Slot {
	file: string;
	target: string;
	shape: string;
	slot: string;
}

interface Aggregation {
	location: string;
	closed: boolean;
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
