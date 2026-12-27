-- One row per day, tool and event. No row is about a person.
CREATE TABLE IF NOT EXISTS usage (
  day TEXT NOT NULL,
  tool TEXT NOT NULL,
  event TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, tool, event)
);
