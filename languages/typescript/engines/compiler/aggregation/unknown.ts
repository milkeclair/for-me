import { empty } from "./empty";
import type { Paths } from "./paths";
export function unknown(reason: string): Paths {
	return [{ ...empty(), reason }];
}
