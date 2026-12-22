const header =
	/^\uFEFF?\/\/ Code generated [^\r\n]+ DO NOT EDIT\.[ \t]*(?:\r?\n|$)/;

export function generated(file: string, text: string) {
	return file.split(/[\\/]/).includes("generated") || header.test(text);
}
