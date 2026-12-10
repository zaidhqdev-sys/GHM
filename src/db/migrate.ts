import 'dotenv/config';

import fs from 'fs/promises';
import path from 'path';
import historicalProvenanceExceptions from '../../config/historical-migration-provenance-exceptions.json';
import { migrationSqlChecksum, matchesMigrationSqlChecksum, normalizeMigrationSqlForExecution, stripPostgresSslConnectionStringOptions } from './migration-checksum';
import { Pool, PoolClient } from 'pg';
import { assertMatchingPostgresTargets, assertNonProductionQualificationTarget, assertPostgresTargetConfiguration } from './postgres-target-guard';
import { assertMigratorDatabaseIdentity, type MigratorDatabaseIdentity } from './migrator-principal';
import { assertAppliedMigrationNames, findOutOfOrderPendingMigration } from './migration-order';
import productionPendingMigrationAllowlist from '../../config/pending-migrations.production.json';
import productionMigrationBatches from '../../config/production-migration-batches.json';
import { assertProductionPendingMigrationAllowlist } from './production-pending-migration-allowlist';
import { selectProductionMigrationBatch, type MigrationBatch } from './migration-batches';

const databaseUrl = process.env.GHM_MIGRATOR_DATABASE_URL?.trim();
const approvedTarget = assertPostgresTargetConfiguration(databaseUrl, {
  databaseName: process.env.GHM_MIGRATION_DATABASE_NAME,
  host: process.env.GHM_MIGRATION_DATABASE_HOST,
  label: 'GHM migration target',
});

const nonProductionMigrationThroughVersion = process.env.GHM_NONPRODUCTION_MIGRATION_THROUGH_VERSION?.trim();
if (nonProductionMigrationThroughVersion !== undefined) {
  const approvedNonProductionMigrationPrefixes = new Set([
    '20261109220000',
    '20261110140000',
    '20261110160000',
    '20261111020000',
    '20261111060000',
  ]);
  if (!approvedNonProductionMigrationPrefixes.has(nonProductionMigrationThroughVersion)) {
    throw new Error('Non-production migration qualification must use an explicitly reviewed migration prefix');
  }
  assertNonProductionQualificationTarget(approvedTarget, 'Non-production migration prefix');
  const explicitlyPinnedNonProductionTarget = assertPostgresTargetConfiguration(databaseUrl, {
    databaseName: process.env.GHM_NONPRODUCTION_DATABASE_NAME,
    host: process.env.GHM_NONPRODUCTION_DATABASE_HOST,
    label: 'GHM non-production migration prefix target',
  });
  assertMatchingPostgresTargets(approvedTarget, explicitlyPinnedNonProductionTarget, 'Non-production migration prefix');
}

const databaseSsl = process.env.DATABASE_SSL === 'true';
if (approvedTarget.databaseName === 'ghm_db' && !databaseSsl) {
  throw new Error('Production migrations require DATABASE_SSL=true with certificate verification enabled');
}

const pool = new Pool({
  connectionString: databaseSsl && databaseUrl
    ? stripPostgresSslConnectionStringOptions(databaseUrl)
    : databaseUrl,
  ssl: databaseSsl ? { rejectUnauthorized: true } : false,
});
const MIGRATION_PATTERN = /^(\d{14})_([a-z0-9][a-z0-9_-]*)\.sql$/;
const MIGRATIONS_DIR = path.resolve(process.cwd(), 'database', 'migrations');
const PUBLIC_LEDGER_TABLE = 'public.ghm_schema_migrations';
const GHM_LEDGER_TABLE = 'ghm.ghm_schema_migrations';
const MIGRATION_LOCK = 731824;
const MIGRATION_OWNER_ROLE = 'ghm_schema_owner';

type Migration = { version: string; name: string; filename: string; sql: string; checksum: string };

const HISTORICAL_PROVENANCE_EXCEPTIONS = historicalProvenanceExceptions as Record<string, string>;

const isDocumentedHistoricalProvenanceException = (version: string, checksum: string): boolean =>
  HISTORICAL_PROVENANCE_EXCEPTIONS[version] === checksum;

const loadMigrations = async (): Promise<Migration[]> => {
  const entries = await fs.readdir(MIGRATIONS_DIR, { withFileTypes: true });
  const migrations: Migration[] = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const match = MIGRATION_PATTERN.exec(entry.name);
    if (!match) continue;
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, entry.name), 'utf8');
    migrations.push({
      version: match[1], name: match[2], filename: entry.name, sql,
      checksum: migrationSqlChecksum(sql),
    });
  }
  migrations.sort((a, b) => a.version.localeCompare(b.version));
  for (let index = 1; index < migrations.length; index += 1) {
    if (migrations[index - 1].version === migrations[index].version) throw new Error(`Duplicate migration version: ${migrations[index].version}`);
  }
  return migrations;
};

const resolveLedgerTable = async (client: PoolClient): Promise<string | null> => {
  const result = await client.query<{ ghm_exists: boolean; public_exists: boolean }>(
    `SELECT to_regclass($1) IS NOT NULL AS ghm_exists, to_regclass($2) IS NOT NULL AS public_exists`,
    [GHM_LEDGER_TABLE, PUBLIC_LEDGER_TABLE],
  );
  if (result.rows[0]?.ghm_exists) return GHM_LEDGER_TABLE;
  if (result.rows[0]?.public_exists) return PUBLIC_LEDGER_TABLE;
  return null;
};

const migrate = async (): Promise<void> => {
  const migrations = await loadMigrations();
  if (migrations.length === 0) throw new Error('No migrations found');
  const client = await pool.connect();
  try {
    const migratorPrincipal = await client.query<MigratorDatabaseIdentity>(`
      SELECT
        current_database() AS current_database,
        current_user,
        session_user,
        has_database_privilege('ghm_migrator', current_database(), 'CONNECT') AS database_connect_privilege,
        has_database_privilege('ghm_migrator', current_database(), 'CREATE') AS database_create_privilege,
        CASE
          WHEN to_regnamespace('ghm') IS NULL THEN false
          ELSE has_schema_privilege('ghm_migrator', 'ghm', 'USAGE')
        END AS schema_usage,
        CASE
          WHEN to_regnamespace('ghm') IS NULL THEN false
          ELSE has_schema_privilege('ghm_migrator', 'ghm', 'CREATE')
        END AS schema_create,
        (
          EXISTS (
            SELECT 1
              FROM pg_class relation
              JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
              CROSS JOIN LATERAL aclexplode(
                COALESCE(relation.relacl, acldefault('r', relation.relowner))
              ) acl
             WHERE namespace.nspname = 'ghm'
               AND relation.relkind IN ('r', 'p', 'v', 'm', 'f')
               AND acl.grantee IN (migrator.oid, 0)
               AND acl.privilege_type IN (
                 'SELECT', 'INSERT', 'UPDATE', 'DELETE',
                 'TRUNCATE', 'REFERENCES', 'TRIGGER'
               )
          )
          OR EXISTS (
            SELECT 1
              FROM pg_class relation
              JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
              CROSS JOIN LATERAL aclexplode(
                COALESCE(relation.relacl, acldefault('S', relation.relowner))
              ) acl
             WHERE namespace.nspname = 'ghm'
               AND relation.relkind = 'S'
               AND acl.grantee IN (migrator.oid, 0)
               AND acl.privilege_type IN ('USAGE', 'SELECT', 'UPDATE')
          )
        ) AS direct_relation_privileges,
        COALESCE((
          SELECT json_agg(json_build_object(
            'schema_name', namespace.nspname,
            'relation_name', relation.relname,
            'relation_kind', relation.relkind::text,
            'grantee', COALESCE(grantee_role.rolname, CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE 'UNKNOWN' END),
            'grantor', grantor_role.rolname,
            'privilege_type', acl.privilege_type,
            'is_grantable', acl.is_grantable
          ))
          FROM pg_class relation
          JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
          CROSS JOIN LATERAL aclexplode(
            COALESCE(relation.relacl, acldefault(
              CASE WHEN relation.relkind = 'S' THEN 'S'::"char" ELSE 'r'::"char" END,
              relation.relowner
            ))
          ) acl
          LEFT JOIN pg_roles grantee_role ON grantee_role.oid = acl.grantee
          JOIN pg_roles grantor_role ON grantor_role.oid = acl.grantor
          WHERE namespace.nspname = 'ghm'
            AND relation.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
            AND acl.grantee IN (migrator.oid, 0)
            AND (
              (relation.relkind = 'S' AND acl.privilege_type IN ('USAGE', 'SELECT', 'UPDATE'))
              OR
              (relation.relkind <> 'S' AND acl.privilege_type IN (
                'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'
              ))
            )
        ), '[]'::json) AS direct_relation_privilege_acl,
        migrator.rolcanlogin AS migrator_rolcanlogin,
        migrator.rolinherit AS migrator_rolinherit,
        migrator.rolsuper AS migrator_rolsuper,
        migrator.rolcreatedb AS migrator_rolcreatedb,
        migrator.rolcreaterole AS migrator_rolcreaterole,
        migrator.rolreplication AS migrator_rolreplication,
        migrator.rolbypassrls AS migrator_rolbypassrls,
        (
          SELECT count(*)::int
            FROM pg_auth_members membership
           WHERE membership.member = migrator.oid
        ) AS direct_membership_count,
        (
          SELECT count(*)::int
            FROM pg_auth_members membership
           WHERE membership.roleid = migrator.oid
        ) AS migrator_member_count,
        COALESCE((
          SELECT json_agg(json_build_object(
            'member_role', member_role.rolname,
            'grantor_role', grantor_role.rolname,
            'admin_option', membership.admin_option,
            'inherit_option', membership.inherit_option,
            'set_option', membership.set_option
          ) ORDER BY member_role.rolname)
          FROM pg_auth_members membership
          JOIN pg_roles member_role ON member_role.oid = membership.member
          JOIN pg_roles grantor_role ON grantor_role.oid = membership.grantor
          WHERE membership.roleid = migrator.oid
        ), '[]'::json) AS migrator_memberships,
        EXISTS (
          SELECT 1
            FROM pg_auth_members membership
           WHERE membership.member = migrator.oid
             AND membership.roleid = schema_owner.oid
             AND membership.admin_option = false
             AND membership.inherit_option = false
             AND membership.set_option = true
        ) AS exact_schema_owner_membership,
        (
          SELECT count(*)::int
            FROM pg_auth_members membership
           WHERE membership.member = schema_owner.oid
        ) AS schema_owner_direct_membership_count,
        COALESCE((
          SELECT json_agg(json_build_object(
            'member_role', member_role.rolname,
            'admin_option', membership.admin_option,
            'inherit_option', membership.inherit_option,
            'set_option', membership.set_option
          ) ORDER BY member_role.rolname)
          FROM pg_auth_members membership
          JOIN pg_roles member_role ON member_role.oid = membership.member
          WHERE membership.roleid = schema_owner.oid
        ), '[]'::json) AS schema_owner_memberships,
        has_database_privilege('ghm_schema_owner', current_database(), 'CREATE') AS schema_owner_database_create_privilege,
        EXISTS (
          SELECT 1
            FROM pg_namespace owned_schema
           WHERE owned_schema.nspname = 'ghm'
             AND owned_schema.nspowner = schema_owner.oid
        ) AS schema_owner_owns_ghm_schema,
        schema_owner.rolcanlogin AS schema_owner_rolcanlogin,
        schema_owner.rolsuper AS schema_owner_rolsuper,
        schema_owner.rolcreatedb AS schema_owner_rolcreatedb,
        schema_owner.rolcreaterole AS schema_owner_rolcreaterole,
        schema_owner.rolreplication AS schema_owner_rolreplication,
        schema_owner.rolbypassrls AS schema_owner_rolbypassrls
      FROM pg_roles migrator
      CROSS JOIN pg_roles schema_owner
      WHERE migrator.rolname = 'ghm_migrator'
        AND schema_owner.rolname = 'ghm_schema_owner'
    `);
    assertMigratorDatabaseIdentity(migratorPrincipal.rows[0], { allowLegacyDirectRelationPrivileges: true });
    if (migratorPrincipal.rows[0].current_database !== approvedTarget.databaseName) {
      throw new Error('Migration refused: connected database does not match the explicitly approved database name');
    }

    await client.query(`SET ROLE ${MIGRATION_OWNER_ROLE}`);
    const identity = await client.query<{ current_user: string; session_user: string; current_database: string }>(`SELECT current_user, session_user, current_database()`);
    if (identity.rows[0]?.current_database !== approvedTarget.databaseName) {
      throw new Error('Migration refused: connected database does not match the explicitly approved database name');
    }
    if (identity.rows[0]?.current_user !== MIGRATION_OWNER_ROLE || identity.rows[0]?.session_user !== 'ghm_migrator') {
      throw new Error(`Migration authority identity mismatch: current_user=${identity.rows[0]?.current_user}, session_user=${identity.rows[0]?.session_user}`);
    }
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATION_LOCK]);

    let ledgerTable = await resolveLedgerTable(client);
    if (!ledgerTable && migrations[0].version !== '00000000000000') {
      throw new Error(`Migration ledger is missing and the first migration is not 00000000000000: ${migrations[0].filename}`);
    }

    const applied = ledgerTable
      ? await client.query<{ version: string; name: string; checksum: string }>(`SELECT version, name, checksum FROM ${ledgerTable}`)
      : { rows: [] as Array<{ version: string; name: string; checksum: string }> };
    assertAppliedMigrationNames(migrations, applied.rows);
    const appliedByVersion = new Map(applied.rows.map((row) => [row.version, row.checksum]));
    if (approvedTarget.databaseName === 'ghm_db') {
      assertProductionPendingMigrationAllowlist(
        migrations,
        new Set(appliedByVersion.keys()),
        productionPendingMigrationAllowlist,
      );
    }
    const outOfOrderPending = findOutOfOrderPendingMigration(
      migrations,
      new Set(appliedByVersion.keys()),
    );
    if (outOfOrderPending) {
      throw new Error(
        `Migration history gap: refusing to replay pending ${outOfOrderPending.pending.version}_${outOfOrderPending.pending.name} before already-applied ${outOfOrderPending.laterApplied.version}_${outOfOrderPending.laterApplied.name}`,
      );
    }

    const pendingMigrations = migrations.filter((migration) => !appliedByVersion.has(migration.version));
    const executionMigrations = approvedTarget.databaseName === 'ghm_db'
      ? selectProductionMigrationBatch(
        migrations.map(({ version, name, checksum }) => ({ version, name, checksum })),
        new Set(appliedByVersion.keys()),
        productionMigrationBatches as MigrationBatch[],
        process.env.GHM_MIGRATION_BATCH_ID,
      )
      : nonProductionMigrationThroughVersion !== undefined
        ? (() => {
          const selected = pendingMigrations.filter((migration) => migration.version <= nonProductionMigrationThroughVersion);
          if (selected.at(-1)?.version !== nonProductionMigrationThroughVersion) {
            throw new Error(`Non-production migration prefix must end at pending migration ${nonProductionMigrationThroughVersion}`);
          }
          return selected;
        })()
        : pendingMigrations;
    const executionVersions = new Set(executionMigrations.map((migration) => migration.version));

    for (const migration of migrations) {
      const existingChecksum = appliedByVersion.get(migration.version);
      if (existingChecksum) {
        if (existingChecksum !== migration.checksum) {
          if (matchesMigrationSqlChecksum(existingChecksum, migration.sql)) {
            console.warn(`Accepted legacy line-ending checksum for ${migration.filename}: database=${existingChecksum}, canonical=${migration.checksum}`);
          } else if (!isDocumentedHistoricalProvenanceException(migration.version, existingChecksum)) {
            throw new Error(`Migration checksum mismatch for ${migration.filename}: database=${existingChecksum}, repository=${migration.checksum}`);
          } else {
            console.warn(`Accepted documented historical migration provenance exception for ${migration.filename}: database=${existingChecksum}, repository=${migration.checksum}`);
          }
        }
        continue;
      }
      if (!executionVersions.has(migration.version)) continue;
      // A UTF-8 BOM is not SQL syntax. Preserve the original bytes for the
      // historical checksum, but remove a leading BOM before PostgreSQL execution.
      await client.query(normalizeMigrationSqlForExecution(migration.sql));
      ledgerTable = await resolveLedgerTable(client);
      if (!ledgerTable) throw new Error(`Migration ${migration.filename} completed but the migration ledger cannot be resolved`);
      await client.query(`INSERT INTO ${ledgerTable} (version, name, checksum) VALUES ($1, $2, $3)`, [migration.version, migration.name, migration.checksum]);
      appliedByVersion.set(migration.version, migration.checksum);
    }
    const remainingDirectRelationPrivileges = await client.query<{
      relation_name: string;
      relation_kind: string;
      grantee: string;
      grantor: string;
      privilege_type: string;
      is_grantable: boolean;
    }>(`
      SELECT relation.relname AS relation_name,
             relation.relkind::text AS relation_kind,
             CASE WHEN acl.grantee = 0 THEN 'PUBLIC' ELSE grantee.rolname END AS grantee,
             grantor.rolname AS grantor,
             acl.privilege_type,
             acl.is_grantable
        FROM pg_class relation
        JOIN pg_namespace namespace ON namespace.oid = relation.relnamespace
        CROSS JOIN LATERAL aclexplode(
          COALESCE(relation.relacl, acldefault(
            CASE WHEN relation.relkind = 'S' THEN 'S'::"char" ELSE 'r'::"char" END,
            relation.relowner
          ))
        ) acl
        LEFT JOIN pg_roles grantee ON grantee.oid = acl.grantee
        JOIN pg_roles grantor ON grantor.oid = acl.grantor
       WHERE namespace.nspname = 'ghm'
         AND relation.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
         AND (acl.grantee IN (SELECT oid FROM pg_roles WHERE rolname = 'ghm_migrator') OR acl.grantee = 0)
         AND (
           (relation.relkind = 'S' AND acl.privilege_type IN ('USAGE', 'SELECT', 'UPDATE'))
           OR
           (relation.relkind <> 'S' AND acl.privilege_type IN (
             'SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'
           ))
         )
       ORDER BY relation.relname, grantee, acl.privilege_type
    `);
    if (remainingDirectRelationPrivileges.rows.length > 0) {
      throw new Error(
        `Migration refused: direct ghm_migrator relation privileges remain after migration execution (ghm_migrator/PUBLIC): ${JSON.stringify(remainingDirectRelationPrivileges.rows)}`,
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

migrate().then(async () => pool.end()).catch(async (error: unknown) => {
  console.error('GHM migration failed:', error);
  await pool.end();
  process.exitCode = 1;
});
