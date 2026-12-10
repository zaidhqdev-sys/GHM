import assert from 'node:assert/strict';
import test from 'node:test';
import { assertMigratorDatabaseIdentity, matchesExpectedLegacyMigratorRelationAcl, matchesExpectedMigratorRoleMemberships, matchesExpectedSchemaOwnerMemberships, type LegacyMigratorRelationAclEntry, type MigratorDatabaseIdentity, type MigratorRoleMembershipEntry, type SchemaOwnerMembershipEntry } from './migrator-principal';

const leastPrivilegeMigrator: MigratorDatabaseIdentity = {
  current_database: 'ghm_disposable_test',
  current_user: 'ghm_migrator',
  session_user: 'ghm_migrator',
  database_connect_privilege: true,
  database_create_privilege: false,
  schema_usage: false,
  schema_create: false,
  direct_relation_privileges: false,
  direct_relation_privilege_acl: [],
  migrator_rolcanlogin: true,
  migrator_rolinherit: false,
  migrator_rolsuper: false,
  migrator_rolcreatedb: false,
  migrator_rolcreaterole: false,
  migrator_rolreplication: false,
  migrator_rolbypassrls: false,
  direct_membership_count: 1,
  migrator_member_count: 1,
  migrator_memberships: [
    { member_role: 'ghm_db_user', grantor_role: 'postgres', admin_option: true, inherit_option: false, set_option: false },
  ],
  exact_schema_owner_membership: true,
  schema_owner_direct_membership_count: 0,
  schema_owner_memberships: [
    { member_role: 'ghm_db_user', admin_option: true, inherit_option: false, set_option: false },
    { member_role: 'ghm_migrator', admin_option: false, inherit_option: false, set_option: true },
  ],
  schema_owner_database_create_privilege: true,
  schema_owner_owns_ghm_schema: true,
  schema_owner_rolcanlogin: false,
  schema_owner_rolsuper: false,
  schema_owner_rolcreatedb: false,
  schema_owner_rolcreaterole: false,
  schema_owner_rolreplication: false,
  schema_owner_rolbypassrls: false,
};


const expectedSchemaOwnerMemberships: SchemaOwnerMembershipEntry[] = [
  { member_role: 'ghm_db_user', admin_option: true, inherit_option: false, set_option: false },
  { member_role: 'ghm_migrator', admin_option: false, inherit_option: false, set_option: true },
];

test('accepts exactly the bounded Render administrator and dedicated migrator memberships', () => {
  assert.equal(matchesExpectedSchemaOwnerMemberships(expectedSchemaOwnerMemberships), true);
});

const expectedMigratorRoleMemberships: MigratorRoleMembershipEntry[] = [
  { member_role: 'ghm_db_user', grantor_role: 'postgres', admin_option: true, inherit_option: false, set_option: false },
];

test('accepts only the exact Render-managed incoming membership on ghm_migrator', () => {
  assert.equal(matchesExpectedMigratorRoleMemberships(expectedMigratorRoleMemberships), true);
  assert.equal(matchesExpectedMigratorRoleMemberships(undefined), false);
  const invalidSets: MigratorRoleMembershipEntry[][] = [
    [],
    [...expectedMigratorRoleMemberships, expectedMigratorRoleMemberships[0]],
    [{ ...expectedMigratorRoleMemberships[0], member_role: 'ghm_runtime' }],
    [{ ...expectedMigratorRoleMemberships[0], grantor_role: 'ghm_db_user' }],
    [{ ...expectedMigratorRoleMemberships[0], admin_option: false }],
    [{ ...expectedMigratorRoleMemberships[0], inherit_option: true }],
    [{ ...expectedMigratorRoleMemberships[0], set_option: true }],
  ];
  for (const memberships of invalidSets) {
    assert.equal(matchesExpectedMigratorRoleMemberships(memberships), false);
  }
});

test('rejects missing, additional, duplicate, or incorrectly configured schema-owner memberships', () => {
  const invalidSets: SchemaOwnerMembershipEntry[][] = [
    [expectedSchemaOwnerMemberships[1]],
    [...expectedSchemaOwnerMemberships, { member_role: 'ghm_runtime', admin_option: false, inherit_option: true, set_option: true }],
    [...expectedSchemaOwnerMemberships, expectedSchemaOwnerMemberships[0]],
    [
      { ...expectedSchemaOwnerMemberships[0], admin_option: false },
      expectedSchemaOwnerMemberships[1],
    ],
    [
      expectedSchemaOwnerMemberships[0],
      { ...expectedSchemaOwnerMemberships[1], inherit_option: true },
    ],
    [
      expectedSchemaOwnerMemberships[0],
      { ...expectedSchemaOwnerMemberships[1], set_option: false },
    ],
  ];

  for (const memberships of invalidSets) {
    assert.equal(matchesExpectedSchemaOwnerMemberships(memberships), false);
  }
  assert.equal(matchesExpectedSchemaOwnerMemberships(undefined), false);
});

test('accepts only the dedicated migrator with one non-inheritable SET path to the NOLOGIN schema owner', () => {
  assert.doesNotThrow(() => assertMigratorDatabaseIdentity(leastPrivilegeMigrator));
});

test('rejects missing, additional or incorrectly configured role memberships', () => {
  for (const override of [
    { direct_membership_count: 0 },
    { direct_membership_count: 2 },
    { migrator_member_count: 0 },
    { migrator_member_count: 2 },
    { migrator_memberships: [] },
    { migrator_memberships: [{ member_role: 'ghm_runtime', grantor_role: 'postgres', admin_option: true, inherit_option: false, set_option: false }] },
    { schema_owner_direct_membership_count: 1 },
    { schema_owner_memberships: [] },
    { schema_owner_memberships: [{ member_role: 'ghm_migrator', admin_option: false, inherit_option: false, set_option: true }] },
    { schema_owner_database_create_privilege: false },
    { schema_owner_owns_ghm_schema: false },
    { exact_schema_owner_membership: false },
  ]) {
    assert.throws(
      () => assertMigratorDatabaseIdentity({ ...leastPrivilegeMigrator, ...override }),
      /Migration database principal failed least-privilege verification/,
    );
  }
});

test('rejects over-privileged migrator or login-capable schema owner roles', () => {
  for (const override of [
    { database_connect_privilege: false },
    { database_create_privilege: true },
    { schema_usage: true },
    { schema_create: true },
    { direct_relation_privileges: true },
    { migrator_rolinherit: true },
    { migrator_rolsuper: true },
    { migrator_rolcreatedb: true },
    { migrator_rolcreaterole: true },
    { migrator_rolreplication: true },
    { migrator_rolbypassrls: true },
    { schema_owner_rolcanlogin: true },
    { schema_owner_rolsuper: true },
    { schema_owner_rolcreatedb: true },
    { schema_owner_rolcreaterole: true },
    { schema_owner_rolreplication: true },
    { schema_owner_rolbypassrls: true },
  ]) {
    assert.throws(
      () => assertMigratorDatabaseIdentity({ ...leastPrivilegeMigrator, ...override }),
      /Migration database principal failed least-privilege verification/,
    );
  }
});

test('rejects a generic or unexpected effective migration identity', () => {
  for (const override of [
    { current_user: 'postgres' },
    { session_user: 'ghm_runtime' },
  ]) {
    assert.throws(
      () => assertMigratorDatabaseIdentity({ ...leastPrivilegeMigrator, ...override }),
      /Migration database principal failed least-privilege verification/,
    );
  }
});

const legacyAcl: LegacyMigratorRelationAclEntry[] = [
  ...[
    'commercial_event',
    'commercial_founding_allocation',
    'commercial_payment_attempt',
    'commercial_payment_transaction',
    'commercial_plan',
    'commercial_plan_entitlement',
    'commercial_plan_price',
    'commercial_plan_version',
    'commercial_provider_event',
    'commercial_subscription',
    'commercial_trial',
    'country',
    'currency',
    'opportunity',
    'opportunity_participant',
    'opportunity_type',
  ].flatMap((relation_name) =>
    ['DELETE', 'INSERT', 'SELECT', 'UPDATE'].map((privilege_type) => ({
      schema_name: 'ghm',
      relation_name,
      relation_kind: 'r',
      grantee: 'ghm_migrator',
      grantor: 'ghm_schema_owner',
      privilege_type,
      is_grantable: false,
    })),
  ),
  ...[
    'account_identity_id_seq',
    'business_id_seq',
    'business_membership_id_seq',
    'commercial_event_id_seq',
    'commercial_founding_allocation_id_seq',
    'commercial_payment_attempt_id_seq',
    'commercial_payment_transaction_id_seq',
    'commercial_plan_entitlement_id_seq',
    'commercial_plan_id_seq',
    'commercial_plan_price_id_seq',
    'commercial_plan_version_id_seq',
    'commercial_provider_event_id_seq',
    'commercial_subscription_id_seq',
    'commercial_trial_id_seq',
    'country_id_seq',
    'currency_id_seq',
    'enquiry_id_seq',
    'opportunity_capability_requirement_id_seq',
    'opportunity_id_seq',
    'opportunity_participant_id_seq',
    'opportunity_type_id_seq',
    'project_id_seq',
    'project_quote_id_seq',
    'review_id_seq',
  ].flatMap((relation_name) =>
    ['SELECT', 'USAGE'].map((privilege_type) => ({
      schema_name: 'ghm',
      relation_name,
      relation_kind: 'S',
      grantee: 'ghm_migrator',
      grantor: 'ghm_schema_owner',
      privilege_type,
      is_grantable: false,
    })),
  ),
];

test('recognizes the exact historical direct ACL fingerprint and rejects mutations to it', () => {
  assert.equal(legacyAcl.length, 112);
  assert.equal(matchesExpectedLegacyMigratorRelationAcl(legacyAcl), true);
  assert.equal(matchesExpectedLegacyMigratorRelationAcl(legacyAcl.slice(1)), false);
  assert.equal(matchesExpectedLegacyMigratorRelationAcl([
    ...legacyAcl,
    { ...legacyAcl[0], relation_name: 'unexpected_table' },
  ]), false);
  assert.equal(matchesExpectedLegacyMigratorRelationAcl([
    ...legacyAcl.slice(1),
    { ...legacyAcl[0], grantee: 'PUBLIC' },
  ]), false);
  assert.equal(matchesExpectedLegacyMigratorRelationAcl([
    ...legacyAcl.slice(1),
    { ...legacyAcl[0], is_grantable: true },
  ]), false);
});

test('allows the exact historical ACL only in explicit bootstrap mode', () => {
  const legacyIdentity = {
    ...leastPrivilegeMigrator,
    direct_relation_privileges: true,
    direct_relation_privilege_acl: legacyAcl,
  };
  assert.throws(
    () => assertMigratorDatabaseIdentity(legacyIdentity),
    /direct_relation_privileges/,
  );
  assert.doesNotThrow(() =>
    assertMigratorDatabaseIdentity(legacyIdentity, { allowLegacyDirectRelationPrivileges: true }),
  );
});
