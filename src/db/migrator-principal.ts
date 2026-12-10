export interface LegacyMigratorRelationAclEntry {
  schema_name: string;
  relation_name: string;
  relation_kind: string;
  grantee: string;
  grantor: string;
  privilege_type: string;
  is_grantable: boolean;
}

const legacyTableNames = [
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
] as const;

const legacySequenceNames = [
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
] as const;

const legacyTablePrivileges = ['DELETE', 'INSERT', 'SELECT', 'UPDATE'] as const;
const legacySequencePrivileges = ['SELECT', 'USAGE'] as const;

const expectedLegacyAclEntries: LegacyMigratorRelationAclEntry[] = [
  ...legacyTableNames.flatMap((relation_name) =>
    legacyTablePrivileges.map((privilege_type) => ({
      schema_name: 'ghm',
      relation_name,
      relation_kind: 'r',
      grantee: 'ghm_migrator',
      grantor: 'ghm_schema_owner',
      privilege_type,
      is_grantable: false,
    })),
  ),
  ...legacySequenceNames.flatMap((relation_name) =>
    legacySequencePrivileges.map((privilege_type) => ({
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

const aclEntryKey = (entry: LegacyMigratorRelationAclEntry): string =>
  [
    entry.schema_name,
    entry.relation_name,
    entry.relation_kind,
    entry.grantee,
    entry.grantor,
    entry.privilege_type,
    String(entry.is_grantable),
  ].join('\u0000');

export const matchesExpectedLegacyMigratorRelationAcl = (
  entries: LegacyMigratorRelationAclEntry[] | undefined,
): boolean => {
  if (!Array.isArray(entries) || entries.length !== expectedLegacyAclEntries.length) return false;
  const expected = new Set(expectedLegacyAclEntries.map(aclEntryKey));
  const actual = new Set(entries.map(aclEntryKey));
  return actual.size === expected.size && [...expected].every((entry) => actual.has(entry));
};

export interface SchemaOwnerMembershipEntry {
  member_role: string;
  admin_option: boolean;
  inherit_option: boolean;
  set_option: boolean;
}

export interface MigratorRoleMembershipEntry {
  member_role: string;
  grantor_role: string;
  admin_option: boolean;
  inherit_option: boolean;
  set_option: boolean;
}

const expectedMigratorRoleMemberships: MigratorRoleMembershipEntry[] = [
  {
    member_role: 'ghm_db_user',
    grantor_role: 'postgres',
    admin_option: true,
    inherit_option: false,
    set_option: false,
  },
];

const migratorRoleMembershipKey = (membership: MigratorRoleMembershipEntry): string =>
  [
    membership.member_role,
    membership.grantor_role,
    membership.admin_option,
    membership.inherit_option,
    membership.set_option,
  ].join('\\u0000');

export const matchesExpectedMigratorRoleMemberships = (
  memberships: MigratorRoleMembershipEntry[] | undefined,
): boolean => {
  if (!Array.isArray(memberships) || memberships.length !== expectedMigratorRoleMemberships.length) return false;
  const expected = new Set(expectedMigratorRoleMemberships.map(migratorRoleMembershipKey));
  const actual = new Set(memberships.map(migratorRoleMembershipKey));
  return actual.size === expected.size && [...expected].every((entry) => actual.has(entry));
};

const expectedSchemaOwnerMemberships: SchemaOwnerMembershipEntry[] = [
  {
    member_role: 'ghm_db_user',
    admin_option: true,
    inherit_option: false,
    set_option: false,
  },
  {
    member_role: 'ghm_migrator',
    admin_option: false,
    inherit_option: false,
    set_option: true,
  },
];

const schemaOwnerMembershipKey = (membership: SchemaOwnerMembershipEntry): string =>
  [membership.member_role, membership.admin_option, membership.inherit_option, membership.set_option].join('\\u0000');

export const matchesExpectedSchemaOwnerMemberships = (
  memberships: SchemaOwnerMembershipEntry[] | undefined,
): boolean => {
  if (!Array.isArray(memberships) || memberships.length !== expectedSchemaOwnerMemberships.length) return false;
  const expected = new Set(expectedSchemaOwnerMemberships.map(schemaOwnerMembershipKey));
  const actual = new Set(memberships.map(schemaOwnerMembershipKey));
  return actual.size === expected.size && [...expected].every((entry) => actual.has(entry));
};

export interface MigratorDatabaseIdentity {
  current_database: string;
  current_user: string;
  session_user: string;
  database_connect_privilege: boolean;
  database_create_privilege: boolean;
  schema_usage: boolean;
  schema_create: boolean;
  direct_relation_privileges: boolean;
  direct_relation_privilege_acl: LegacyMigratorRelationAclEntry[];
  migrator_rolcanlogin: boolean;
  migrator_rolinherit: boolean;
  migrator_rolsuper: boolean;
  migrator_rolcreatedb: boolean;
  migrator_rolcreaterole: boolean;
  migrator_rolreplication: boolean;
  migrator_rolbypassrls: boolean;
  direct_membership_count: number;
  migrator_member_count: number;
  migrator_memberships: MigratorRoleMembershipEntry[];
  exact_schema_owner_membership: boolean;
  schema_owner_direct_membership_count: number;
  schema_owner_memberships: SchemaOwnerMembershipEntry[];
  schema_owner_database_create_privilege: boolean;
  schema_owner_owns_ghm_schema: boolean;
  schema_owner_rolcanlogin: boolean;
  schema_owner_rolsuper: boolean;
  schema_owner_rolcreatedb: boolean;
  schema_owner_rolcreaterole: boolean;
  schema_owner_rolreplication: boolean;
  schema_owner_rolbypassrls: boolean;
}

export const assertMigratorDatabaseIdentity = (
  identity: MigratorDatabaseIdentity | undefined,
  options: { allowLegacyDirectRelationPrivileges?: boolean } = {},
): void => {
  if (!identity) throw new Error('Migration database principal could not be resolved');

  const expectedFlags: Partial<Record<keyof MigratorDatabaseIdentity, boolean | number>> = {
    database_connect_privilege: true,
    database_create_privilege: false,
    schema_usage: false,
    schema_create: false,
    migrator_rolcanlogin: true,
    migrator_rolinherit: false,
    migrator_rolsuper: false,
    migrator_rolcreatedb: false,
    migrator_rolcreaterole: false,
    migrator_rolreplication: false,
    migrator_rolbypassrls: false,
    direct_membership_count: 1,
    migrator_member_count: 1,
    exact_schema_owner_membership: true,
    schema_owner_direct_membership_count: 0,
    schema_owner_database_create_privilege: true,
    schema_owner_owns_ghm_schema: true,
    schema_owner_rolcanlogin: false,
    schema_owner_rolsuper: false,
    schema_owner_rolcreatedb: false,
    schema_owner_rolcreaterole: false,
    schema_owner_rolreplication: false,
    schema_owner_rolbypassrls: false,
  };
  const invalidFlags = Object.entries(expectedFlags)
    .filter(([key, expected]) => identity[key as keyof MigratorDatabaseIdentity] !== expected)
    .map(([key]) => key);

  if (!matchesExpectedSchemaOwnerMemberships(identity.schema_owner_memberships)) {
    invalidFlags.push('schema_owner_memberships');
  }

  if (!matchesExpectedMigratorRoleMemberships(identity.migrator_memberships)) {
    invalidFlags.push('migrator_memberships');
  }

  const legacyAclMatches = matchesExpectedLegacyMigratorRelationAcl(identity.direct_relation_privilege_acl);
  if (
    identity.direct_relation_privileges &&
    !(options.allowLegacyDirectRelationPrivileges === true && legacyAclMatches)
  ) {
    invalidFlags.push('direct_relation_privileges');
  }

  if (
    identity.current_user !== 'ghm_migrator' ||
    identity.session_user !== 'ghm_migrator' ||
    invalidFlags.length > 0
  ) {
    throw new Error(
      `Migration database principal failed least-privilege verification: current_user=${identity.current_user}, session_user=${identity.session_user}, invalid_flags=${invalidFlags.join(',') || 'none'}`,
    );
  }
};
