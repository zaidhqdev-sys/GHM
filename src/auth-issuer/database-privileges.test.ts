import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertAuthIssuerDatabasePrivileges,
  type AuthIssuerDatabasePrivileges,
} from './database-privileges';

const leastPrivilege: AuthIssuerDatabasePrivileges = {
  database_connect_privilege: true,
  database_create_privilege: false,
  schema_usage: true,
  schema_create: false,
  direct_relation_privileges: false,
  executable_functions: ['ghm.auth_login(text)'],
  expected_functions: ['ghm.auth_login(text)'],
  unsafe_function_defaults: false,
  unsafe_security_definer_functions: [],
  public_executable_security_definer_functions: [],
  unsafe_function_grantees: [],
  runtime_executable_auth_functions: [
    'ghm.auth_lookup_external_identity(text, text)',
    'ghm.auth_lookup_business_external_mapping(text, text)',
  ],
  expected_runtime_auth_functions: [
    'ghm.auth_lookup_external_identity(text, text)',
    'ghm.auth_lookup_business_external_mapping(text, text)',
  ],
  expected_runtime_pre_cutover_auth_functions: [
    'ghm.auth_create_account(text, text, text, text, text, integer, integer, integer)',
    'ghm.auth_lookup_password_by_normalized_email(text)',
    'ghm.auth_set_password(bigint, text, text, text, integer, integer, integer)',
    'ghm.auth_rehash_password_if_unchanged(bigint, text, text, integer, integer, integer)',
    'ghm.auth_create_session_with_refresh(bigint, bytea)',
    'ghm.auth_validate_session(bigint)',
    'ghm.auth_rotate_refresh(bytea, bytea)',
    'ghm.auth_revoke_by_refresh_hash(bytea, text)',
    'ghm.auth_issue_recovery(bigint, bytea, timestamp with time zone)',
    'ghm.auth_redeem_recovery(bytea)',
    'ghm.auth_redeem_recovery_with_count(bytea)',
    'ghm.auth_reset_password_with_recovery(bytea, text, text, integer, integer, integer)',
    'ghm.auth_lookup_quoteflow_migration_reset_enrollment(text)',
    'ghm.auth_complete_quoteflow_migration_reset(bytea, text, integer, integer, integer)',
    'ghm.auth_lookup_external_identity(text, text)',
    'ghm.auth_lookup_business_external_mapping(text, text)',
  ],
};

test('accepts only the exact issuer function allow-list and isolated database privileges', () => {
  assert.doesNotThrow(() => assertAuthIssuerDatabasePrivileges(leastPrivilege));
});


test('accepts the exact 16-function Resource API overlap state while issuer allow-list remains exact', () => {
  assert.doesNotThrow(() => assertAuthIssuerDatabasePrivileges({
    ...leastPrivilege,
    runtime_executable_auth_functions: leastPrivilege.expected_runtime_pre_cutover_auth_functions,
  }));
});

test('rejects every runtime ACL state other than exact overlap or exact final allow-list', () => {
  for (const runtimeFunctions of [
    [],
    ['ghm.auth_lookup_external_identity(text, text)'],
    [...leastPrivilege.expected_runtime_pre_cutover_auth_functions, 'ghm.auth_unreviewed()'],
    leastPrivilege.expected_runtime_pre_cutover_auth_functions.slice(1),
  ]) {
    assert.throws(
      () => assertAuthIssuerDatabasePrivileges({
        ...leastPrivilege,
        runtime_executable_auth_functions: runtimeFunctions,
      }),
      /resource_runtime_auth_function_allow_list_mismatch/,
    );
  }
});

test('rejects missing schema usage, schema CREATE and direct relation privileges', () => {
  for (const override of [
    { database_connect_privilege: false },
    { database_create_privilege: true },
    { schema_usage: false },
    { schema_create: true },
    { direct_relation_privileges: true },
  ]) {
    assert.throws(
      () => assertAuthIssuerDatabasePrivileges({ ...leastPrivilege, ...override }),
      /database privileges failed least-privilege verification/,
    );
  }
});

test('rejects extra/missing issuer functions and unsafe future defaults', () => {
  for (const override of [
    { executable_functions: [...leastPrivilege.executable_functions, 'ghm.auth_unreviewed()'] },
    { executable_functions: [] },
    { unsafe_function_defaults: true },
    { runtime_executable_auth_functions: ['ghm.auth_lookup_external_identity(text, text)'] },
    { runtime_executable_auth_functions: [...leastPrivilege.runtime_executable_auth_functions, 'ghm.auth_create_account(text)'] },
  ]) {
    assert.throws(
      () => assertAuthIssuerDatabasePrivileges({ ...leastPrivilege, ...override }),
      /database privileges failed least-privilege verification/,
    );
  }
});


test('rejects SECURITY DEFINER functions with unexpected owners or unsafe search_path', () => {
  assert.throws(
    () => assertAuthIssuerDatabasePrivileges({
      ...leastPrivilege,
      unsafe_security_definer_functions: ['ghm.auth_sensitive_operation()'],
    }),
    /unsafe_security_definer_functions/,
  );
});


test('rejects issuer-only function grants to any non-owner principal other than the issuer', () => {
  assert.throws(
    () => assertAuthIssuerDatabasePrivileges({
      ...leastPrivilege,
      unsafe_function_grantees: ['ghm.auth_create_account(text)'],
    }),
    /unsafe_function_grantees/,
  );
});


test('rejects PUBLIC EXECUTE on any SECURITY DEFINER function', () => {
  assert.throws(
    () => assertAuthIssuerDatabasePrivileges({
      ...leastPrivilege,
      public_executable_security_definer_functions: ['ghm.auth_sensitive_operation()'],
    }),
    /public_executable_security_definer_functions/,
  );
});
