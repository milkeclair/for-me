export interface Operation {
	name: string;
	location: string;
	entry: boolean;
	users: string[];
}

export interface Surface {
	functions: Operation[];
	selectors: string[][];
}
