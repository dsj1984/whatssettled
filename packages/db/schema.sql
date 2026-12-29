CREATE TABLE `actors` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`url` text,
	`operator_id` text,
	FOREIGN KEY (`operator_id`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "actors_kind" CHECK("actors"."kind" IN ('person', 'team', 'organization', 'ai_system', 'tool', 'site'))
);

CREATE TABLE `aliases` (
	`problem_id` text NOT NULL,
	`alias` text NOT NULL,
	`norm` text NOT NULL,
	`kind` text NOT NULL,
	PRIMARY KEY(`problem_id`, `norm`, `kind`),
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "aliases_kind" CHECK("aliases"."kind" IN ('name', 'abbreviation', 'lean_name', 'source_id', 'external_id'))
);

CREATE INDEX `ix_alias_norm` ON `aliases` (`norm`);
CREATE TABLE `assertions` (
	`id` text PRIMARY KEY NOT NULL,
	`claim_id` text,
	`statement_version_id` text,
	`dimension` text NOT NULL,
	`value` text NOT NULL,
	`actor_id` text NOT NULL,
	`method` text NOT NULL,
	`method_detail` text,
	`evidence_id` text,
	`review_id` text,
	`source_record_version_id` text,
	`source_url` text NOT NULL,
	`asserted_at` text,
	`observed_at` text NOT NULL,
	FOREIGN KEY (`claim_id`) REFERENCES `claims`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`statement_version_id`) REFERENCES `statement_versions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`actor_id`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`evidence_id`) REFERENCES `evidence`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`review_id`) REFERENCES `reviews`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_record_version_id`) REFERENCES `source_record_versions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "assertions_method" CHECK("assertions"."method" IN ('reported', 'ran_checker', 'read', 'extracted_by_model', 'curated', 'derived')),
	CONSTRAINT "assertions_subject" CHECK("assertions"."claim_id" IS NOT NULL OR "assertions"."statement_version_id" IS NOT NULL)
);

CREATE INDEX `ix_as_claim` ON `assertions` (`claim_id`,`dimension`,`observed_at`);
CREATE TABLE `changes` (
	`id` text PRIMARY KEY NOT NULL,
	`statement_id` text NOT NULL,
	`at` text NOT NULL,
	`kind` text NOT NULL,
	`before_text` text,
	`after_text` text NOT NULL,
	`source_url` text NOT NULL,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `ix_chg_at` ON `changes` (`at`);
CREATE TABLE `claim_actors` (
	`claim_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`role` text NOT NULL,
	PRIMARY KEY(`claim_id`, `actor_id`, `role`),
	FOREIGN KEY (`claim_id`) REFERENCES `claims`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`actor_id`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "claim_actors_role" CHECK("claim_actors"."role" IN ('claimant', 'formalizer', 'submitter'))
);

CREATE TABLE `claim_statements` (
	`claim_id` text NOT NULL,
	`statement_version_id` text NOT NULL,
	`effect` text NOT NULL,
	`match_rule` text NOT NULL,
	PRIMARY KEY(`claim_id`, `statement_version_id`),
	FOREIGN KEY (`claim_id`) REFERENCES `claims`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`statement_version_id`) REFERENCES `statement_versions`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `ix_cs_version` ON `claim_statements` (`statement_version_id`);
CREATE TABLE `claims` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`claimed_at` text,
	`not_shown` text,
	`source_url` text NOT NULL,
	`source_record_id` text,
	`supersedes_id` text,
	FOREIGN KEY (`source_record_id`) REFERENCES `source_records`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`supersedes_id`) REFERENCES `claims`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "claims_kind" CHECK("claims"."kind" IN ('result', 'fidelity', 'relation'))
);

CREATE TABLE `computer_checks` (
	`problem_id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`object` text NOT NULL,
	`based_on_json` text NOT NULL,
	`state` text NOT NULL,
	`model` text NOT NULL,
	`prompt_version` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "computer_checks_kind" CHECK("computer_checks"."kind" IN ('calculation', 'example')),
	CONSTRAINT "computer_checks_state" CHECK("computer_checks"."state" IN ('ai_checked', 'out_of_date', 'withdrawn'))
);

CREATE TABLE `corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`subject_ref` text NOT NULL,
	`what_was_wrong` text NOT NULL,
	`what_changed` text NOT NULL,
	`reported_url` text,
	`corrected_at` text NOT NULL
);

CREATE TABLE `discrepancies` (
	`id` text PRIMARY KEY NOT NULL,
	`statement_id` text NOT NULL,
	`type` text NOT NULL,
	`left_position` text,
	`right_ref` text NOT NULL,
	`first_seen` text NOT NULL,
	`closed_at` text,
	`rule_version` integer NOT NULL,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`left_position`) REFERENCES `positions`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `ix_dis_open` ON `discrepancies` (`closed_at`,`type`);
CREATE TABLE `evidence` (
	`id` text PRIMARY KEY NOT NULL,
	`claim_id` text NOT NULL,
	`kind` text NOT NULL,
	`url` text NOT NULL,
	`version_ref` text,
	`external_id` text,
	`details_json` text NOT NULL,
	`stance` text NOT NULL,
	FOREIGN KEY (`claim_id`) REFERENCES `claims`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "evidence_kind" CHECK("evidence"."kind" IN ('paper', 'lean_proof', 'checker_log', 'computation', 'dataset', 'web_page')),
	CONSTRAINT "evidence_stance" CHECK("evidence"."stance" IN ('supports', 'attacks'))
);

CREATE INDEX `ix_ev_claim` ON `evidence` (`claim_id`);
CREATE INDEX `ix_ev_external` ON `evidence` (`external_id`);
CREATE TABLE `explanations` (
	`id` text PRIMARY KEY NOT NULL,
	`problem_id` text NOT NULL,
	`language` text NOT NULL,
	`version` integer NOT NULL,
	`body_json` text NOT NULL,
	`citations_json` text NOT NULL,
	`based_on_json` text NOT NULL,
	`state` text NOT NULL,
	`model` text,
	`prompt_version` text,
	`reviewer_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewer_id`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "explanations_state" CHECK("explanations"."state" IN ('draft', 'ai_checked', 'human_reviewed', 'out_of_date', 'withdrawn'))
);

CREATE UNIQUE INDEX `explanations_problem_id_language_version_unique` ON `explanations` (`problem_id`,`language`,`version`);
CREATE TABLE `fields` (
	`id` text PRIMARY KEY NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	`scheme_code` text,
	`openalex_id` text,
	`tier` text NOT NULL,
	FOREIGN KEY (`parent_id`) REFERENCES `fields`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "fields_tier" CHECK("fields"."tier" IN ('formal', 'computational', 'empirical', 'interpretive', 'security'))
);

CREATE TABLE `guesses` (
	`problem_id` text NOT NULL,
	`kind` text NOT NULL,
	`best` integer NOT NULL,
	`earliest` integer NOT NULL,
	`latest` integer NOT NULL,
	`confidence` integer NOT NULL,
	`evidence` text NOT NULL,
	`quotes_json` text NOT NULL,
	`model` text NOT NULL,
	`prompt_version` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`problem_id`, `kind`),
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "guesses_kind" CHECK("guesses"."kind" IN ('settled_year')),
	CONSTRAINT "guesses_evidence" CHECK("guesses"."evidence" IN ('two_sources', 'stated', 'paper_date', 'unconfirmed', 'hint', 'memory'))
);

CREATE TABLE `match_decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`left_ref` text NOT NULL,
	`right_ref` text NOT NULL,
	`score` real NOT NULL,
	`signals_json` text NOT NULL,
	`state` text NOT NULL,
	`decided_by` text,
	`decided_at` text,
	FOREIGN KEY (`decided_by`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "match_decisions_state" CHECK("match_decisions"."state" IN ('queued', 'same', 'variant', 'different', 'expired'))
);

CREATE TABLE `news` (
	`problem_id` text PRIMARY KEY NOT NULL,
	`dated` text NOT NULL,
	`text` text NOT NULL,
	`source_title` text NOT NULL,
	`source_url` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `outcomes` (
	`problem_id` text PRIMARY KEY NOT NULL,
	`explanation_id` text NOT NULL,
	`body_json` text NOT NULL,
	`citations_json` text NOT NULL,
	`based_on_json` text NOT NULL,
	`state` text NOT NULL,
	`model` text NOT NULL,
	`prompt_version` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`explanation_id`) REFERENCES `explanations`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "outcomes_state" CHECK("outcomes"."state" IN ('ai_checked', 'out_of_date', 'withdrawn'))
);

CREATE TABLE `paper_problems` (
	`paper_id` text NOT NULL,
	`problem_id` text NOT NULL,
	`match_rule` text NOT NULL,
	`says` text,
	`conditional` integer NOT NULL,
	`statement_ids_json` text NOT NULL,
	`quote` text,
	`read_by` text,
	`read_at` text,
	PRIMARY KEY(`paper_id`, `problem_id`),
	FOREIGN KEY (`paper_id`) REFERENCES `papers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "paper_problems_rule" CHECK("paper_problems"."match_rule" IN ('number', 'name')),
	CONSTRAINT "paper_problems_says" CHECK("paper_problems"."says" IN ('settles', 'partial', 'about', 'mentions'))
);

CREATE INDEX `ix_pp_problem` ON `paper_problems` (`problem_id`);
CREATE TABLE `papers` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`authors_json` text NOT NULL,
	`url` text NOT NULL,
	`version_date` text NOT NULL,
	`withdrawn` integer NOT NULL,
	`found_at` text NOT NULL,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `part_sentences` (
	`statement_id` text PRIMARY KEY NOT NULL,
	`text` text NOT NULL,
	`based_on_json` text NOT NULL,
	`state` text NOT NULL,
	`model` text NOT NULL,
	`prompt_version` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "part_sentences_state" CHECK("part_sentences"."state" IN ('ai_checked', 'out_of_date', 'withdrawn'))
);

CREATE TABLE `positions` (
	`id` text PRIMARY KEY NOT NULL,
	`statement_id` text NOT NULL,
	`source_id` text NOT NULL,
	`value` text NOT NULL,
	`original_word` text NOT NULL,
	`match_rule` text NOT NULL,
	`said_by` text,
	`derived_from_position` text,
	`source_record_version_id` text,
	`source_url` text NOT NULL,
	`asserted_at` text,
	`observed_at` text NOT NULL,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`said_by`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`derived_from_position`) REFERENCES `positions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_record_version_id`) REFERENCES `source_record_versions`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `ix_pos_statement` ON `positions` (`statement_id`,`source_id`,`observed_at`);
CREATE TABLE `prizes` (
	`id` text PRIMARY KEY NOT NULL,
	`statement_id` text NOT NULL,
	`name` text NOT NULL,
	`amount` integer,
	`currency` text,
	`body_id` text,
	`source_url` text NOT NULL,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`body_id`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `problem_fields` (
	`problem_id` text NOT NULL,
	`field_id` text NOT NULL,
	PRIMARY KEY(`problem_id`, `field_id`),
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`field_id`) REFERENCES `fields`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `problems` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`lifecycle` text NOT NULL,
	`successor_id` text,
	`featured_rank` integer,
	`created_at` text NOT NULL,
	FOREIGN KEY (`successor_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "problems_lifecycle" CHECK("problems"."lifecycle" IN ('active', 'merged', 'split', 'removed'))
);

CREATE TABLE `questions` (
	`problem_id` text NOT NULL,
	`language` text NOT NULL,
	`text` text NOT NULL,
	`based_on_json` text NOT NULL,
	`state` text NOT NULL,
	`model` text NOT NULL,
	`prompt_version` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`problem_id`, `language`),
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "questions_state" CHECK("questions"."state" IN ('ai_checked', 'out_of_date', 'withdrawn'))
);

CREATE TABLE `relations` (
	`from_statement` text NOT NULL,
	`to_statement` text NOT NULL,
	`kind` text NOT NULL,
	`evidence_url` text,
	`decided_by` text NOT NULL,
	`decided_at` text NOT NULL,
	PRIMARY KEY(`from_statement`, `to_statement`, `kind`),
	FOREIGN KEY (`from_statement`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`to_statement`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "relations_kind" CHECK("relations"."kind" IN ('equivalent', 'implies', 'special_case_of', 'generalizes', 'variant_of', 'negation_of', 'split_from'))
);

CREATE INDEX `ix_rel_to` ON `relations` (`to_statement`,`kind`);
CREATE TABLE `reviews` (
	`id` text PRIMARY KEY NOT NULL,
	`claim_id` text NOT NULL,
	`reviewer_id` text NOT NULL,
	`scope` text NOT NULL,
	`url` text NOT NULL,
	`reviewed_at` text,
	FOREIGN KEY (`claim_id`) REFERENCES `claims`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reviewer_id`) REFERENCES `actors`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `runs` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text,
	`outcome` text NOT NULL,
	`upstream_version` text,
	`parser_version` text NOT NULL,
	`counts_json` text NOT NULL,
	`error` text,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "runs_outcome" CHECK("runs"."outcome" IN ('ok', 'partial', 'failed', 'unchanged', 'held'))
);

CREATE TABLE `snapshots` (
	`sha256` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`source_id` text NOT NULL,
	`r2_key` text NOT NULL,
	`url` text NOT NULL,
	`bytes` integer NOT NULL,
	`fetched_at` text NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `source_record_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`source_record_id` text NOT NULL,
	`content_hash` text NOT NULL,
	`snapshot_sha256` text,
	`run_id` text NOT NULL,
	`title` text,
	`fields_json` text NOT NULL,
	`derived_from` text,
	`derived_version` text,
	`observed_at` text NOT NULL,
	FOREIGN KEY (`source_record_id`) REFERENCES `source_records`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`snapshot_sha256`) REFERENCES `snapshots`(`sha256`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE INDEX `ix_srv_record` ON `source_record_versions` (`source_record_id`,`observed_at`);
CREATE UNIQUE INDEX `source_record_versions_source_record_id_content_hash_unique` ON `source_record_versions` (`source_record_id`,`content_hash`);
CREATE TABLE `source_records` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`native_id` text NOT NULL,
	`url` text NOT NULL,
	`first_seen` text NOT NULL,
	`last_seen` text NOT NULL,
	`gone_at` text,
	FOREIGN KEY (`source_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE UNIQUE INDEX `source_records_source_id_native_id_unique` ON `source_records` (`source_id`,`native_id`);
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`home_url` text NOT NULL,
	`license_spdx` text,
	`license_note` text,
	`attribution` text NOT NULL,
	`kind` text NOT NULL,
	`upstream_id` text,
	`stale_after_h` integer NOT NULL,
	`adapter_kind` text NOT NULL,
	`mode` text NOT NULL,
	`cadence` text,
	`state` text NOT NULL,
	FOREIGN KEY (`upstream_id`) REFERENCES `sources`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sources_kind" CHECK("sources"."kind" IN ('registry', 'claimant', 'checker', 'prize_body', 'index', 'curated', 'reference')),
	CONSTRAINT "sources_adapter_kind" CHECK("sources"."adapter_kind" IN ('git', 'json-api', 'file', 'tap', 'feed', 'html', 'none')),
	CONSTRAINT "sources_cadence" CHECK("sources"."cadence" IN ('every-run', 'daily', 'weekly', 'monthly')),
	CONSTRAINT "sources_mode" CHECK("sources"."mode" IN ('sweep', 'lookup')),
	CONSTRAINT "sources_state" CHECK("sources"."state" IN ('candidate', 'shadow', 'live', 'degraded', 'retired', 'hidden'))
);

CREATE TABLE `statement_status` (
	`statement_id` text PRIMARY KEY NOT NULL,
	`headline_rule` text NOT NULL,
	`headline_text` text NOT NULL,
	`best_claim_id` text,
	`vector_json` text NOT NULL,
	`rule_version` integer NOT NULL,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`best_claim_id`) REFERENCES `claims`(`id`) ON UPDATE no action ON DELETE no action
);

CREATE TABLE `statement_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`statement_id` text NOT NULL,
	`kind` text NOT NULL,
	`language` text NOT NULL,
	`body` text,
	`norm_hash` text NOT NULL,
	`lean_name` text,
	`context_json` text NOT NULL,
	`translates_id` text,
	`source_record_version_id` text,
	`license_spdx` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`statement_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`translates_id`) REFERENCES `statement_versions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_record_version_id`) REFERENCES `source_record_versions`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "statement_versions_kind" CHECK("statement_versions"."kind" IN ('formal', 'natural'))
);

CREATE INDEX `ix_sv_statement` ON `statement_versions` (`statement_id`,`kind`);
CREATE INDEX `ix_sv_lean` ON `statement_versions` (`lean_name`);
CREATE INDEX `ix_sv_hash` ON `statement_versions` (`norm_hash`);
CREATE UNIQUE INDEX `statement_versions_statement_id_kind_language_norm_hash_unique` ON `statement_versions` (`statement_id`,`kind`,`language`,`norm_hash`);
CREATE TABLE `statements` (
	`id` text PRIMARY KEY NOT NULL,
	`problem_id` text NOT NULL,
	`role` text NOT NULL,
	`label` text NOT NULL,
	`sort` integer NOT NULL,
	`lifecycle` text NOT NULL,
	`successor_id` text,
	FOREIGN KEY (`problem_id`) REFERENCES `problems`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`successor_id`) REFERENCES `statements`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "statements_role" CHECK("statements"."role" IN ('main', 'part', 'variant', 'special_case', 'generalization')),
	CONSTRAINT "statements_lifecycle" CHECK("statements"."lifecycle" IN ('active', 'merged', 'removed'))
);

CREATE INDEX `ix_stmt_problem` ON `statements` (`problem_id`,`sort`);
