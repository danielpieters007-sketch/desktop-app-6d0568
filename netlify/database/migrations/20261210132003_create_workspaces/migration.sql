CREATE TABLE "workspaces" (
	"user_id" uuid PRIMARY KEY,
	"data" jsonb NOT NULL,
	"revision" integer NOT NULL
);
