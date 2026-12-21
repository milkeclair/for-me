import { load } from "./config/load";
import { report } from "./diagnostic";
import { biome } from "./engines/biome/check";

export function check(options: { write: boolean }) {
	const settings = load();
	report(settings, biome(options));
}
