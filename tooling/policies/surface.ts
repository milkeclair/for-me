import { posix } from "node:path";
import type { Intent } from "../config/intent";

export interface Operation {
	name: string;
	location: string;
	entry: boolean;
	users: string[];
}

export interface Surface {
	files: SourceUnit[];
	inactive: string[];
	functions: Operation[];
	selectors: string[][];
}

export interface Review {
	surface: Surface;
	groups: string[];
	intents: Map<string, Intent>;
}

export function encodeReview(review: Review) {
	return {
		declarations: review.surface,
		groups: review.groups.map((group) =>
			posix.normalize(group.replaceAll("\\", "/")),
		),
		// 理由の文章は表示側に残し、Leanには検証済みの設定名と公開範囲を渡す。
		intents: Array.from(review.intents, ([directory, intent]) => ({
			directory,
			api: intent.api ?? null,
			kind: intent.kind ?? null,
			entry: intent.entry ?? null,
		})),
	};
}

export interface SourceUnit {
	path: string;
	root: boolean;
	body: boolean;
	exports: { name: string; location: string }[];
	links: { owner: string; target: string; use: string; flow: string }[];
}
