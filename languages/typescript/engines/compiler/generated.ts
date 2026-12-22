export function generated(file: string) {
	return file.split(/[\\/]/).includes("generated");
}
