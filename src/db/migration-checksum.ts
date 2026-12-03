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

const findFirstSqlToken = (sql: string): number => {
  let index = 0;
  while (index < sql.length) {
    while (/\s/.test(sql[index] ?? '')) index += 1;
    if (sql.startsWith('--', index)) {
      const newline = sql.indexOf('\n', index + 2);
      index = newline < 0 ? sql.length : newline + 1;
      continue;
    }
    if (sql.startsWith('/*', index)) {
      index += 2;
      let depth = 1;
      while (index < sql.length && depth > 0) {
        if (sql.startsWith('/*', index)) { depth += 1; index += 2; }
        else if (sql.startsWith('*/', index)) { depth -= 1; index += 2; }
        else index += 1;
      }
      if (depth !== 0) throw new Error('Unterminated SQL block comment in migration');
      continue;
    }
    break;
  }
  return index;
};

/**
 * Strip the runner-owned outer transaction wrapper while preserving comments
 * and checksum input. Only a BEGIN following leading SQL trivia is removed.
 */
export const normalizeMigrationSqlForExecution = (sql: string): string => {
  const withoutBom = sql.replace(/^\uFEFF/, '');
  const firstToken = findFirstSqlToken(withoutBom);
  const prefix = withoutBom.slice(0, firstToken);
  const body = withoutBom.slice(firstToken).replace(/^BEGIN\s*;\s*/i, '');
  return (prefix + body).replace(/\s*COMMIT\s*;\s*$/, '\n');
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
