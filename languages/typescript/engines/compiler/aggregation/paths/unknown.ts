import { empty } from "./empty";
import type { Paths } from "./sequence";

export const unknown = (reason: string): Paths => {
	return [{ ...empty(), reason }];
};
