import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';

if (process.env.NODE_ENV !== 'test') throw new Error('Business Analytics qualification is restricted to NODE_ENV=test');
const runtimeUrl = process.env.GHM_RUNTIME_DATABASE_URL ?? process.env.DATABASE_URL;
const migratorUrl = process.env.GHM_MIGRATOR_DATABASE_URL;
if (!runtimeUrl || !migratorUrl || runtimeUrl === migratorUrl) throw new Error('Distinct runtime and migrator database URLs are required');

const ssl = process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined;
const runtimePool = new Pool({ connectionString: runtimeUrl, ssl });
const migratorPool = new Pool({ connectionString: migratorUrl, ssl });
const marker = `business-analytics-${randomUUID()}`;
const fixture = { accountIds: [], businessIds: [], enquiryIds: [], opportunityIds: [], projectIds: [], quoteIds: [] };

const withSchemaOwner = async (work) => {
  const client = await migratorPool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE ghm_schema_owner');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
};

const createAccount = async (name, role) => withSchemaOwner(async client => {
  const result = await client.query(
    'INSERT INTO ghm.account_identity (full_name, role) VALUES ($1,$2) RETURNING id',
    [name, role],
  );
  const id = Number(result.rows[0].id);
  fixture.accountIds.push(id);
  return id;
});

const createBusiness = async (name, ownerId, membershipRole = 'owner') => withSchemaOwner(async client => {
  const result = await client.query(
    `INSERT INTO ghm.business (name, slug, verification_status, is_verified, is_active)
     VALUES ($1,$2,'approved',true,true) RETURNING id`,
    [name, `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${randomUUID().slice(0,8)}`],
  );
  const businessId = Number(result.rows[0].id);
  await client.query(
    `INSERT INTO ghm.business_membership
      (business_id, account_id, membership_role, membership_status, created_by)
     VALUES ($1,$2,$3,'active',$2)`,
    [businessId, ownerId, membershipRole],
  );
  fixture.businessIds.push(businessId);
  return businessId;
});

const identity = async (pool, expectedRole) => {
  const result = await pool.query(
    'SELECT current_database() AS database_name, session_user, current_user, current_role',
  );
  const row = result.rows[0];
  assert.equal(row.database_name, process.env.GHM_QUALIFICATION_DATABASE_NAME);
  assert.equal(row.session_user, expectedRole);
  assert.equal(row.current_user, expectedRole);
  assert.equal(row.current_role, expectedRole);
};

const cleanup = async () => withSchemaOwner(async client => {
  await client.query('DELETE FROM ghm.enquiry WHERE id = ANY($1::bigint[])', [fixture.enquiryIds]);
  await client.query('DELETE FROM ghm.opportunity WHERE id = ANY($1::bigint[])', [fixture.opportunityIds]);
  await client.query('DELETE FROM ghm.project_quote WHERE id = ANY($1::bigint[])', [fixture.quoteIds]);
  await client.query('DELETE FROM ghm.project WHERE id = ANY($1::bigint[])', [fixture.projectIds]);
  await client.query('DELETE FROM ghm.business WHERE id = ANY($1::bigint[])', [fixture.businessIds]);
  await client.query('DELETE FROM ghm.account_identity WHERE id = ANY($1::bigint[])', [fixture.accountIds]);
});

try {
  await Promise.all([identity(runtimePool, 'ghm_runtime'), identity(migratorPool, 'ghm_migrator')]);
  console.log('BUSINESS ANALYTICS RUNTIME / CLEANUP IDENTITIES PASS');

  const acl = await migratorPool.query(`
    SELECT
      has_table_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_engagement_event'), 'SELECT') AS event_select,
      has_table_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_engagement_event'), 'INSERT') AS event_insert,
      has_table_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_engagement_event'), 'UPDATE') AS event_update,
      has_table_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_engagement_event'), 'DELETE') AS event_delete,
      has_sequence_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_engagement_event_id_seq'), 'USAGE') AS event_sequence_usage,
      has_table_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_profile_view_visitor'), 'SELECT') AS visitor_select,
      has_table_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_profile_view_visitor'), 'INSERT') AS visitor_insert,
      has_table_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business_profile_view_visitor'), 'UPDATE') AS visitor_update,
      has_column_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business'), (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid=(SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business') AND a.attname='profile_views'), 'UPDATE') AS profile_views_update,
      has_column_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business'), (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid=(SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business') AND a.attname='updated_at'), 'UPDATE') AS updated_at_update,
      has_column_privilege('ghm_runtime', (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business'), (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid=(SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='ghm' AND c.relname='business') AND a.attname='is_featured'), 'UPDATE') AS featured_update,
      has_schema_privilege('ghm_runtime', (SELECT oid FROM pg_namespace WHERE nspname='ghm'), 'CREATE') AS schema_create
  `);
  const privileges = acl.rows[0];
  for (const key of ['event_select','event_insert','event_sequence_usage','visitor_select','visitor_insert','visitor_update','profile_views_update','updated_at_update']) {
    assert.equal(privileges[key], true, `missing required runtime privilege: ${key}`);
  }
  for (const key of ['event_update','event_delete','featured_update','schema_create']) {
    assert.equal(privileges[key], false, `unexpected runtime privilege: ${key}`);
  }
  console.log('BUSINESS ANALYTICS RUNTIME LEAST-PRIVILEGE ACL PASS');

  const customerId = await createAccount(`${marker} customer`, 'customer');
  const ownerId = await createAccount(`${marker} owner`, 'business');
  const memberId = await createAccount(`${marker} member`, 'business');
  const otherOwnerId = await createAccount(`${marker} other owner`, 'business');
  const businessA = await createBusiness(`${marker} A`, ownerId);
  const businessB = await createBusiness(`${marker} B`, otherOwnerId);
  await withSchemaOwner(async client => {
    await client.query(
      `INSERT INTO ghm.business_membership
        (business_id, account_id, membership_role, membership_status, created_by)
       VALUES ($1,$2,'member','active',$3)`,
      [businessA, memberId, ownerId],
    );
  });

  const { PostgresBusinessAnalyticsRepository } = await import('../dist/resources/business-analytics/repository.js');
  const analyticsRepository = new PostgresBusinessAnalyticsRepository(runtimePool);
  const visitorId = `${marker}-visitor`;
  const firstView = await analyticsRepository.recordEngagementEvent(null, {
    businessId: businessA, eventType: 'profile_view', context: { visitor_id: visitorId }, source: 'web',
  });
  assert.ok(firstView);
  const duplicateView = await analyticsRepository.recordEngagementEvent(null, {
    businessId: businessA, eventType: 'profile_view', context: { visitor_id: visitorId }, source: 'web',
  });
  assert.equal(duplicateView, null, 'same visitor must be deduplicated for the same Business');
  const crossBusinessView = await analyticsRepository.recordEngagementEvent(null, {
    businessId: businessB, eventType: 'profile_view', context: { visitor_id: visitorId }, source: 'web',
  });
  assert.ok(crossBusinessView, 'same visitor must remain independent across Businesses');

  await withSchemaOwner(async client => {
    await client.query(
      `UPDATE ghm.business_profile_view_visitor
       SET last_viewed_at = now() - interval '25 hours'
       WHERE business_id = $1 AND visitor_id = $2`,
      [businessA, visitorId],
    );
  });
  const expiredView = await analyticsRepository.recordEngagementEvent(null, {
    businessId: businessA, eventType: 'profile_view', context: { visitor_id: visitorId }, source: 'web',
  });
  assert.ok(expiredView, 'visitor must be accepted again after the 24-hour window');
  const callEvent = await analyticsRepository.recordEngagementEvent(null, {
    businessId: businessA, eventType: 'call', context: { surface: 'profile' }, source: 'web',
  });
  assert.ok(callEvent);

  const counters = await runtimePool.query(
    'SELECT id, profile_views FROM ghm.business WHERE id = ANY($1::bigint[]) ORDER BY id',
    [[businessA, businessB]],
  );
  assert.equal(Number(counters.rows.find(row => Number(row.id) === businessA).profile_views), 2);
  assert.equal(Number(counters.rows.find(row => Number(row.id) === businessB).profile_views), 1);
  console.log('BUSINESS ANALYTICS ANONYMOUS DEDUPE / BUSINESS ISOLATION / 24H EXPIRY PASS');
  console.log('BUSINESS ANALYTICS PROFILE VIEW TRIGGER UNDER GH M_RUNTIME PASS');

  const { EnquiryServiceImpl } = await import('../dist/resources/enquiry/service.js');
  const { PostgresEnquiryRepository } = await import('../dist/resources/enquiry/repository.js');
  const enquiryService = new EnquiryServiceImpl(new PostgresEnquiryRepository(runtimePool));
  const enquiry = await enquiryService.createEnquiry(
    { userId: customerId, role: 'customer' },
    {
      businessId: businessA,
      customerName: `${marker} customer`,
      project: `${marker} project`,
      description: 'Analytics qualification enquiry fixture.',
      city: 'Durban',
      source: 'marketplace',
    },
  );
  fixture.enquiryIds.push(enquiry.id);
  if (enquiry.opportunityId) fixture.opportunityIds.push(enquiry.opportunityId);

  const projectId = await withSchemaOwner(async client => {
    const result = await client.query(
      `INSERT INTO ghm.project
        (account_id,title,description,category,province,city,budget_min,budget_max,urgency,status)
       VALUES ($1,$2,$3,'construction','KwaZulu-Natal','Durban',10000,25000,'standard','open')
       RETURNING id`,
      [customerId, `${marker} project`, 'Analytics qualification project fixture.'],
    );
    const id = Number(result.rows[0].id);
    fixture.projectIds.push(id);
    return id;
  });
  await withSchemaOwner(async client => {
    const result = await client.query(
      `INSERT INTO ghm.project_quote
        (project_id,business_id,amount,labour_min,labour_max,materials_min,materials_max,total_min,total_max,duration_days,description,status)
       VALUES ($1,$2,15000,5000,7000,7000,9000,12000,16000,30,$3,'accepted')
       RETURNING id`,
      [projectId, businessA, `${marker} accepted quote fixture`],
    );
    fixture.quoteIds.push(Number(result.rows[0].id));
  });

  const dashboard = await analyticsRepository.getDashboard({ userId: ownerId, role: 'business' }, businessA, 30);
  assert.ok(dashboard);
  assert.equal(dashboard.business_id, businessA);
  assert.equal(dashboard.period_days, 30);
  assert.equal(dashboard.engagement.profile_views, 2);
  assert.equal(dashboard.engagement.calls, 1);
  assert.equal(dashboard.leads, 1, 'GHM Enquiry rows map to analytics leads');
  assert.equal(dashboard.quotes, 1, 'GHM Project Quote rows map to analytics quotes');
  assert.equal(dashboard.projects_won, 1, 'accepted Project Quote rows map to projects_won');
  assert.equal(dashboard.conversion_rate, 100);
  assert.equal(dashboard.recent_activity.length, 3);
  const memberDashboard = await analyticsRepository.getDashboard({ userId: memberId, role: 'business' }, businessA, 30);
  assert.equal(memberDashboard, null, 'ordinary members must not read owner/admin analytics');
  const crossBusinessDashboard = await analyticsRepository.getDashboard({ userId: ownerId, role: 'business' }, businessB, 30);
  assert.equal(crossBusinessDashboard, null, 'non-members must not read another Business dashboard');
  console.log('BUSINESS ANALYTICS ENQUIRY / PROJECT QUOTE DASHBOARD MAPPING + AUTHORIZATION PASS');
  console.log('GHM BUSINESS ANALYTICS POSTGRES QUALIFICATION: PASS');
} finally {
  try {
    await cleanup();
  } finally {
    await Promise.all([runtimePool.end(), migratorPool.end()]);
  }
}
