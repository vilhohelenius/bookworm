CREATE TABLE books (
  id           INTEGER PRIMARY KEY,
  user_email   TEXT    NOT NULL,
  title        TEXT    NOT NULL,
  author       TEXT    NOT NULL,
  genre        TEXT,
  pages        INTEGER CHECK (pages > 0),
  cover_url    TEXT,
  isbn         TEXT,
  series       TEXT,
  series_no    REAL,
  status       TEXT    NOT NULL DEFAULT 'tbr' CHECK (status IN ('tbr','reading','read','dnf')),
  started_on   TEXT,
  finished_on  TEXT,
  read_year    INTEGER,
  rating       REAL    CHECK (rating BETWEEN 0 AND 10 AND rating * 2 = CAST(rating * 2 AS INTEGER)),
  review       TEXT,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX books_user_status ON books(user_email, status);
CREATE INDEX books_user_year   ON books(user_email, read_year);

CREATE TABLE goals (
  user_email TEXT    NOT NULL,
  year       INTEGER NOT NULL,
  target     INTEGER NOT NULL CHECK (target > 0),
  PRIMARY KEY (user_email, year)
);
