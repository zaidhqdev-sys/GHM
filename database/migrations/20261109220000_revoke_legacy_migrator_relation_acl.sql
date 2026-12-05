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

REVOKE ALL PRIVILEGES ON SEQUENCE
  ghm.account_identity_id_seq,
  ghm.business_id_seq,
  ghm.business_membership_id_seq,
  ghm.commercial_event_id_seq,
  ghm.commercial_founding_allocation_id_seq,
  ghm.commercial_payment_attempt_id_seq,
  ghm.commercial_payment_transaction_id_seq,
  ghm.commercial_plan_entitlement_id_seq,
  ghm.commercial_plan_id_seq,
  ghm.commercial_plan_price_id_seq,
  ghm.commercial_plan_version_id_seq,
  ghm.commercial_provider_event_id_seq,
  ghm.commercial_subscription_id_seq,
  ghm.commercial_trial_id_seq,
  ghm.country_id_seq,
  ghm.currency_id_seq,
  ghm.enquiry_id_seq,
  ghm.opportunity_capability_requirement_id_seq,
  ghm.opportunity_id_seq,
  ghm.opportunity_participant_id_seq,
  ghm.opportunity_type_id_seq,
  ghm.project_id_seq,
  ghm.project_quote_id_seq,
  ghm.review_id_seq
FROM ghm_migrator;
