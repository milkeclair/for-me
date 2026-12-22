import metadata from "../dist/catalog.json";

export const catalog = metadata.map(({ rule }) => rule);
