-- pgvector stores knowledge embeddings; btree_gist lets the appointment exclusion constraint combine
-- an equality column (org_id) with a time range.
CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS btree_gist;
