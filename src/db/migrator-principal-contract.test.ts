import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const migrationRunner = fs.readFileSync(path.resolve(process.cwd(), 'src/db/migrate.ts'), 'utf8');

test('migration runner verifies the dedicated migrator role before SET ROLE', () => {
  const verifier = migrationRunner.indexOf('assertMigratorDatabaseIdentity(migratorPrincipal.rows[0], { allowLegacyDirectRelationPrivileges: true })');
  const setRole = migrationRunner.indexOf('SET ROLE ${MIGRATION_OWNER_ROLE}');
  assert.ok(verifier >= 0 && setRole > verifier, 'migrator ACL verification must precede schema-owner role activation');
  assert.match(migrationRunner, /FROM pg_auth_members/);
  assert.match(migrationRunner, /membership\.admin_option = false/);
  assert.match(migrationRunner, /membership\.set_option = true/);
  assert.match(migrationRunner, /has_database_privilege\('ghm_migrator'/);
  assert.match(migrationRunner, /has_schema_privilege\('ghm_migrator'/);
  assert.match(migrationRunner, /direct_relation_privileges/);
  assert.match(migrationRunner, /aclexplode\(/);
  assert.match(migrationRunner, /direct_relation_privilege_acl/);
  assert.match(migrationRunner, /direct_membership_count/);
  assert.match(migrationRunner, /migrator_member_count/);
  assert.match(migrationRunner, /migrator_memberships/);
  assert.match(migrationRunner, /grantor_role/);
  assert.match(migrationRunner, /JOIN pg_roles grantor_role ON grantor_role\.oid = membership\.grantor/);
  assert.match(migrationRunner, /COALESCE\(\(\s*SELECT json_agg\(json_build_object\(/);
  assert.match(migrationRunner, /'grantor_role', grantor_role\.rolname/);
  assert.match(migrationRunner, /'admin_option', membership\.admin_option/);
  assert.match(migrationRunner, /'inherit_option', membership\.inherit_option/);
  assert.match(migrationRunner, /'set_option', membership\.set_option/);
  assert.match(migrationRunner, /WHERE membership\.roleid = migrator\.oid/);
  assert.match(migrationRunner, /schema_owner_memberships/);
  assert.match(migrationRunner, /member_role/);
  assert.match(migrationRunner, /membership\.admin_option/);
  assert.match(migrationRunner, /membership\.inherit_option/);
  assert.match(migrationRunner, /membership\.set_option/);
  assert.match(migrationRunner, /JOIN pg_roles member_role ON member_role\.oid = membership\.member/);
  assert.match(migrationRunner, /schema_owner_direct_membership_count/);
  assert.match(migrationRunner, /membership.inherit_option = false/);
  assert.match(migrationRunner, /migrator\.rolcreaterole AS migrator_rolcreaterole/);
  assert.match(migrationRunner, /schema_owner\.rolcanlogin AS schema_owner_rolcanlogin/);
  assert.match(migrationRunner, /schema_owner\.rolreplication AS schema_owner_rolreplication/);
  assert.match(migrationRunner, /schema_owner\.rolbypassrls AS schema_owner_rolbypassrls/);
  assert.match(migrationRunner, /identity\.rows\[0\]\?\.current_user !== MIGRATION_OWNER_ROLE/);
  assert.match(migrationRunner, /identity\.rows\[0\]\?\.session_user !== 'ghm_migrator'/);
});


test('migration runner verifies schema-owner database CREATE and GHM schema ownership', () => {
  assert.match(migrationRunner, /has_database_privilege\('ghm_schema_owner', current_database\(\), 'CREATE'\) AS schema_owner_database_create_privilege/);
  assert.match(migrationRunner, /owned_schema\.nspowner = schema_owner\.oid/);
});


test('production migration runner enforces verified TLS and strips URL-level SSL overrides', () => {
  assert.match(migrationRunner, /Production migrations require DATABASE_SSL=true with certificate verification enabled/);
  assert.match(migrationRunner, /stripPostgresSslConnectionStringOptions\(databaseUrl\)/);
  assert.match(migrationRunner, /ssl: databaseSsl \? \{ rejectUnauthorized: true \} : false/);
  assert.doesNotMatch(migrationRunner, /rejectUnauthorized:\s*false/);
});


test('migration runner rejects missing migrations that precede applied repository versions', () => {
  assert.match(migrationRunner, /findOutOfOrderPendingMigration\(/);
  assert.match(migrationRunner, /Migration history gap: refusing to replay pending/);
  const guard = migrationRunner.indexOf('findOutOfOrderPendingMigration(');
  const execution = migrationRunner.indexOf('normalizeMigrationSqlForExecution(migration.sql)');
  assert.ok(guard >= 0 && execution > guard, 'migration ordering guard must run before any migration SQL');
});

test('migration runner verifies no migrator or PUBLIC relation ACL remains before commit', () => {
  const postCheck = migrationRunner.indexOf('remainingDirectRelationPrivileges');
  const commit = migrationRunner.indexOf("await client.query('COMMIT')");
  assert.ok(postCheck >= 0 && commit > postCheck, 'strict ACL post-check must precede commit');
  assert.match(migrationRunner, /acl\.grantee IN \(SELECT oid FROM pg_roles WHERE rolname = 'ghm_migrator'\) OR acl\.grantee = 0/);
  assert.match(migrationRunner, /direct ghm_migrator relation privileges remain/);
});

test('migration runner uses exact legacy ACL bootstrap before activating schema-owner role', () => {
  const verifier = migrationRunner.indexOf('assertMigratorDatabaseIdentity(migratorPrincipal.rows[0], { allowLegacyDirectRelationPrivileges: true })');
  const setRole = migrationRunner.indexOf('SET ROLE ${MIGRATION_OWNER_ROLE}');
  assert.ok(verifier >= 0 && setRole > verifier);
  assert.match(migrationRunner, /allowLegacyDirectRelationPrivileges: true/);
});
