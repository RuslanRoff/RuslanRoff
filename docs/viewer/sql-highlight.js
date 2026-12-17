/* Read-only PostgreSQL syntax highlighting for the portfolio's saved SQL queries. */
(() => {
  const keyword = new Set("SELECT FROM WHERE JOIN INNER LEFT RIGHT FULL OUTER CROSS NATURAL ON USING AS DISTINCT ALL GROUP BY HAVING ORDER ASC DESC NULLS FIRST LAST LIMIT OFFSET FETCH NEXT ROWS ONLY WITH RECURSIVE UNION INTERSECT EXCEPT AND OR NOT IS NULL TRUE FALSE UNKNOWN IN EXISTS BETWEEN LIKE ILIKE SIMILAR TO CASE WHEN THEN ELSE END OVER PARTITION WINDOW FILTER WITHIN RANGE ROW GROUPS UNBOUNDED PRECEDING FOLLOWING CURRENT INSERT INTO VALUES UPDATE SET DELETE RETURNING CREATE TABLE VIEW ALTER DROP TRUNCATE BEGIN COMMIT ROLLBACK CONFLICT DO NOTHING DEFAULT PRIMARY KEY FOREIGN REFERENCES UNIQUE CHECK CONSTRAINT CAST COLLATE AT TIME ZONE".split(" "));
  const functions = new Set("COUNT SUM AVG MIN MAX ROUND DATE_TRUNC DATE_PART EXTRACT COALESCE NULLIF CONCAT LOWER UPPER LENGTH TRIM SUBSTRING NOW CURRENT_DATE CURRENT_TIMESTAMP RANK DENSE_RANK ROW_NUMBER LAG LEAD FIRST_VALUE LAST_VALUE PERCENTILE_CONT PERCENTILE_DISC ARRAY_AGG STRING_AGG GREATEST LEAST ABS CEIL FLOOR".split(" "));
  const types = new Set("DATE TIMESTAMP TIMESTAMPTZ TIME INTERVAL NUMERIC DECIMAL INT INTEGER BIGINT SMALLINT REAL FLOAT BOOLEAN TEXT VARCHAR CHAR JSON JSONB UUID BYTEA SERIAL BIGSERIAL MONEY".split(" "));
  const token = /(--[^\r\n]*|\/\*[\s\S]*?\*\/)|((?:[eE])?'(?:''|\\.|[^'])*'|\$(?:[a-zA-Z_]\w*)?\$[\s\S]*?\$(?:[a-zA-Z_]\w*)?\$)|("(?:[^"]|"")*")|(\b(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?\b)|([A-Za-z_][A-Za-z0-9_$]*)|(::|<=|>=|<>|!=|\|\||[-+*/%<>=])|([(),.;])/g;
  document.querySelectorAll(".sql-document pre.source code").forEach(code => {
    const source = code.textContent;
    const fragment = document.createDocumentFragment();
    let last = 0;
    for (const match of source.matchAll(token)) {
      if (match.index > last) fragment.append(document.createTextNode(source.slice(last, match.index)));
      const value = match[0], upper = value.toUpperCase();
      let kind = "";
      if (match[1]) kind = "comment";
      else if (match[2]) kind = "string";
      else if (match[3]) kind = "identifier";
      else if (match[4]) kind = "number";
      else if (match[5]) {
        if (keyword.has(upper)) kind = "keyword";
        else if (functions.has(upper)) kind = "function";
        else if (types.has(upper)) kind = "type";
      }
      else if (match[6]) kind = "operator";
      else if (match[7]) kind = "punctuation";
      if (kind) {
        const span = document.createElement("span");
        span.className = "sql-token sql-" + kind;
        span.textContent = value;
        fragment.append(span);
      } else fragment.append(document.createTextNode(value));
      last = match.index + value.length;
    }
    if (last < source.length) fragment.append(document.createTextNode(source.slice(last)));
    code.replaceChildren(fragment);
    code.classList.add("sql-highlighted");
    const pre = code.parentElement;
    pre.setAttribute("tabindex", "0");
    pre.setAttribute("aria-label", "Запрос PostgreSQL");
  });
})();