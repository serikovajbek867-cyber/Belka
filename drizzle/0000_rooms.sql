CREATE TABLE rooms (
 code TEXT PRIMARY KEY NOT NULL,
 version INTEGER NOT NULL,
 content TEXT NOT NULL,
 touched INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX rooms_touched ON rooms(touched);
