import crypto from 'crypto';

export const normalizeMigrationSqlForChecksum = (sql: string): string =>
  sql.replace(/\r\n?/g, '\n');

export const migrationSqlChecksum = (sql: string): string =>
  crypto.createHash('sha256').update(normalizeMigrationSqlForChecksum(sql), 'utf8').digest('hex');

export const matchesMigrationSqlChecksum = (storedChecksum: string, sql: string): boolean => {
  const normalizedSql = normalizeMigrationSqlForChecksum(sql);
  const canonicalChecksum = migrationSqlChecksum(normalizedSql);
  if (storedChecksum === canonicalChecksum) return true;

  // Backward compatibility for ledgers written before checksum line endings were normalized.
  const legacyCrlfChecksum = crypto
    .createHash('sha256')
    .update(normalizedSql.replace(/\n/g, '\r\n'), 'utf8')
    .digest('hex');
  return storedChecksum === legacyCrlfChecksum;
};

type SqlStatement = {
  tokens: string[];
  firstTokenStart: number;
  terminatorEnd: number;
};

/**
 * Split SQL into semicolon-terminated statements while ignoring semicolons and
 * transaction words inside comments, quoted strings/identifiers, and
 * dollar-quoted function bodies. Comments are trivia and do not become tokens.
 */
const scanSqlStatements = (sql: string): SqlStatement[] => {
  const statements: SqlStatement[] = [];
  let tokens: string[] = [];
  let firstTokenStart = -1;
  let index = 0;

  const skipTrivia = (): void => {
    while (index < sql.length) {
      if (/\s/.test(sql[index])) {
        index += 1;
        continue;
      }
      if (sql.startsWith('--', index)) {
        const newline = sql.indexOf('\n', index + 2);
        index = newline < 0 ? sql.length : newline + 1;
        continue;
      }
      if (sql.startsWith('/*', index)) {
        index += 2;
        let depth = 1;
        while (index < sql.length && depth > 0) {
          if (sql.startsWith('/*', index)) {
            depth += 1;
            index += 2;
          } else if (sql.startsWith('*/', index)) {
            depth -= 1;
            index += 2;
          } else {
            index += 1;
          }
        }
        if (depth !== 0) throw new Error('Unterminated SQL block comment in migration');
        continue;
      }
      break;
    }
  };

  while (index < sql.length) {
    skipTrivia();
    if (index >= sql.length) break;

    if (sql[index] === ';') {
      if (tokens.length > 0) {
        statements.push({ tokens, firstTokenStart, terminatorEnd: index + 1 });
      }
      tokens = [];
      firstTokenStart = -1;
      index += 1;
      continue;
    }

    const start = index;
    if (sql[index] === "'" || sql[index] === '"') {
      const quote = sql[index++];
      let closed = false;
      while (index < sql.length) {
        if (sql[index] === '\\') {
          index = Math.min(index + 2, sql.length);
        } else if (sql[index] === quote) {
          if (sql[index + 1] === quote) index += 2;
          else {
            index += 1;
            closed = true;
            break;
          }
        } else index += 1;
      }
      if (!closed) throw new Error('Unterminated quoted SQL value in migration');
      tokens.push('<quoted>');
    } else if (sql[index] === '


/**
 * node-postgres replaces an explicitly supplied ssl object when SSL options
 * are present in the connection URL. Remove URL-level SSL controls so the
 * migration runner's verified TLS policy remains authoritative.
 */
export const stripPostgresSslConnectionStringOptions = (connectionString: string): string => {
  const url = new URL(connectionString);
  for (const key of [...url.searchParams.keys()]) {
    if (/^ssl/i.test(key) || key.toLowerCase() === 'uselibpqcompat') url.searchParams.delete(key);
  }
  return url.toString();
};
) {
      const delimiter = /^\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/.exec(sql.slice(index))?.[0];
      if (delimiter) {
        index += delimiter.length;
        const closing = sql.indexOf(delimiter, index);
        if (closing < 0) throw new Error('Unterminated dollar-quoted SQL body in migration');
        index = closing + delimiter.length;
        tokens.push('<dollar-quoted>');
      } else {
        tokens.push(sql[index++]);
      }
    } else {
      const identifier = /^[A-Za-z_][A-Za-z0-9_$]*/.exec(sql.slice(index))?.[0];
      if (identifier) {
        tokens.push(identifier.toUpperCase());
        index += identifier.length;
      } else {
        tokens.push(sql[index++]);
      }
    }
    if (firstTokenStart < 0) firstTokenStart = start;
  }

  if (tokens.length > 0) {
    throw new Error('Unterminated SQL statement in migration; refusing to normalize transaction wrappers');
  }
  return statements;
};

/**
 * Prepare canonical migration SQL for the runner's already-open transaction.
 * Strip only a first top-level BEGIN statement and a last top-level COMMIT
 * statement. SQL comments are ignored for classification but preserved;
 * strings, identifiers, and dollar-quoted function bodies are opaque.
 * Checksum calculation always uses the untouched canonical SQL.
 */
export const normalizeMigrationSqlForExecution = (sql: string): string => {
  const withoutBom = sql.replace(/^\uFEFF/, '');
  const statements = scanSqlStatements(withoutBom);
  const removals: Array<{ start: number; end: number }> = [];
  const first = statements[0];
  const last = statements[statements.length - 1];

  if (first?.tokens.length === 1 && first.tokens[0] === 'BEGIN') {
    removals.push({ start: first.firstTokenStart, end: first.terminatorEnd });
  }
  if (last?.tokens.length === 1 && last.tokens[0] === 'COMMIT') {
    removals.push({ start: last.firstTokenStart, end: last.terminatorEnd });
  }

  let normalized = withoutBom;
  for (const removal of removals.sort((a, b) => b.start - a.start)) {
    normalized = normalized.slice(0, removal.start) + normalized.slice(removal.end);
  }
  return normalized;
};


/**
 * node-postgres replaces an explicitly supplied ssl object when SSL options
 * are present in the connection URL. Remove URL-level SSL controls so the
 * migration runner's verified TLS policy remains authoritative.
 */
export const stripPostgresSslConnectionStringOptions = (connectionString: string): string => {
  const url = new URL(connectionString);
  for (const key of [...url.searchParams.keys()]) {
    if (/^ssl/i.test(key) || key.toLowerCase() === 'uselibpqcompat') url.searchParams.delete(key);
  }
  return url.toString();
};
