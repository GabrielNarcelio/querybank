export type Token = { type: "keyword" | "string" | "number" | "comment" | "function" | "text"; value: string };

const KEYWORDS = new Set(
  "select from where and or not in is null as join left right inner outer full on group by order having limit offset insert into values update set delete create table alter drop index view distinct union all case when then else end exists between like ilike asc desc with returning primary key foreign references default begin commit rollback declare if cross natural using top truncate grant revoke procedure function trigger exec execute go nolock".split(" "),
);

const RE = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()|([A-Za-z_][A-Za-z0-9_]*)|(\s+|.)/g;

export function tokenizeSql(sql: string): Token[] {
  const out: Token[] = [];
  for (const m of sql.matchAll(RE)) {
    if (m[1]) out.push({ type: "comment", value: m[1] });
    else if (m[2]) out.push({ type: "string", value: m[2] });
    else if (m[3]) out.push({ type: "number", value: m[3] });
    else if (m[4]) out.push({ type: KEYWORDS.has(m[4].toLowerCase()) ? "keyword" : "function", value: m[4] });
    else if (m[5]) out.push({ type: KEYWORDS.has(m[5].toLowerCase()) ? "keyword" : "text", value: m[5] });
    else out.push({ type: "text", value: m[0] });
  }
  return out;
}
