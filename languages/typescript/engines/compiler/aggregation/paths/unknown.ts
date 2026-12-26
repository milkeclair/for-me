import { empty } from "./empty";
import type { Paths } from "./sequence";

export function unknown(reason: string): Paths {
	return [{ ...empty(), reason }];
}
