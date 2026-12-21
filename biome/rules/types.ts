import {
	ast,
	defineRule,
	registerDiagnostic,
	type TsReferenceType,
} from "@biomejs/runtime/plugin";

const utility =
	/^(ReturnType|Parameters|ConstructorParameters|InstanceType|Partial|Required|Readonly|Record|Pick|Omit|Exclude|Extract|NonNullable|Awaited|ThisParameterType|OmitThisParameter|ThisType|Uppercase|Lowercase|Capitalize|Uncapitalize|NoInfer)$/;

function nestedUtility(node: TsReferenceType) {
	const name = node.name?.text;

	if (!name || !utility.test(name)) {
		return false;
	}

	return node
		.ancestors()
		.some(
			(parent) =>
				parent.kind === "TS_REFERENCE_TYPE" && parent.name?.text === name,
		);
}

const propertyLimit = 2;

export const checkTypes = defineRule({
	query: ast(
		"TS_REFERENCE_TYPE",
		"TS_OBJECT_TYPE",
		"TS_AS_EXPRESSION",
		"TS_TYPE_ASSERTION_EXPRESSION",
		"JS_VARIABLE_DECLARATION",
		"JS_FOR_VARIABLE_DECLARATION",
		"JS_CLASS_DECLARATION",
		"JS_CLASS_EXPRESSION",
		"JS_CLASS_EXPORT_DEFAULT_DECLARATION",
	),
	run(node) {
		switch (node.kind) {
			case "TS_REFERENCE_TYPE":
				if (nestedUtility(node)) {
					registerDiagnostic(
						node,
						"error",
						"同じユーティリティ型の入れ子を避けてください。",
					);
				}
				break;
			case "TS_OBJECT_TYPE":
				if (
					node.parent?.kind !== "TS_TYPE_ALIAS_DECLARATION" &&
					node.members.filter(
						(member) => member.kind === "TS_PROPERTY_SIGNATURE_TYPE_MEMBER",
					).length > propertyLimit
				) {
					registerDiagnostic(
						node,
						"error",
						"3プロパティ以上のインライン型には名前を付けてください。",
					);
				}
				break;
			case "TS_AS_EXPRESSION":
			case "TS_TYPE_ASSERTION_EXPRESSION":
				if (node.ty?.text !== "const") {
					registerDiagnostic(node, "error", "型アサーションを避けてください。");
				}
				break;
			case "JS_VARIABLE_DECLARATION":
			case "JS_FOR_VARIABLE_DECLARATION":
				if (node.kindToken === "let") {
					registerDiagnostic(node, "error", "let を避けてください。");
				}
				break;
			case "JS_CLASS_DECLARATION":
			case "JS_CLASS_EXPRESSION":
			case "JS_CLASS_EXPORT_DEFAULT_DECLARATION":
				registerDiagnostic(node, "error", "クラスを避けてください。");
				break;
		}
	},
});
