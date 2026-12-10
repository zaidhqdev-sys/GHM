-- Remove the historical direct relation privileges granted to ghm_migrator.
-- Historical migrations are checksum-protected and remain unchanged.
-- The migration runner admits only the exact known legacy ACL fingerprint
-- before SET ROLE ghm_schema_owner; this migration removes that fingerprint.

REVOKE ALL PRIVILEGES ON TABLE
  ghm.commercial_event,
  ghm.commercial_founding_allocation,
  ghm.commercial_payment_attempt,
  ghm.commercial_payment_transaction,
  ghm.commercial_plan,
  ghm.commercial_plan_entitlement,
  ghm.commercial_plan_price,
  ghm.commercial_plan_version,
  ghm.commercial_provider_event,
  ghm.commercial_subscription,
  ghm.commercial_trial,
  ghm.country,
  ghm.currency,
  ghm.opportunity,
  ghm.opportunity_participant,
  ghm.opportunity_type
FROM ghm_migrator;

-- Use the schema-wide sequence form because later historical migrations may
-- introduce sequences after the original blanket grants were issued. The
-- preflight admits no sequence ACL beyond the exact known legacy fingerprint.
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA ghm FROM ghm_migrator;
