import { version } from "./bump";

if (import.meta.main) {
	const [latest, bump, custom] = Bun.argv.slice(2);
	console.log(version({ latest, bump, custom }));
}
