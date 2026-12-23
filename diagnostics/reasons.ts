import a11y from "./reasons/biome/a11y.json";
import complexity from "./reasons/biome/complexity.json";
import correctness from "./reasons/biome/correctness.json";
import nursery from "./reasons/biome/nursery.json";
import performance from "./reasons/biome/performance.json";
import security from "./reasons/biome/security.json";
import style from "./reasons/biome/style.json";
import suspicious from "./reasons/biome/suspicious.json";
import forme from "./reasons/forme.json";
import go from "./reasons/go.json";

const biome = {
	a11y,
	complexity,
	correctness,
	nursery,
	performance,
	security,
	style,
	suspicious,
};

const reasonsByRule = new Map([
	...Object.entries(forme),
	...Object.entries(go),
]);

for (const [group, entries] of Object.entries(biome)) {
	for (const [name, why] of Object.entries(entries)) {
		reasonsByRule.set(`lint/${group}/${name}`, why);
	}
}

reasonsByRule.set(
	"format",
	"表記の好みで差分が増えるのを抑え、レビューで処理や設計の変更を見つけやすくします。",
);
reasonsByRule.set(
	"assist/source/organizeImports",
	"読み込み順とグループ分けを揃え、依存の追加や削除を差分から確認しやすくします。",
);
reasonsByRule.set(
	"typecheck",
	"型や参照先を解決できない状態では、Goの解析結果を信頼できないためです。",
);

export const reasons: ReadonlyMap<string, string> = reasonsByRule;
