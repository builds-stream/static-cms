CREATE TABLE posts (slug TEXT PRIMARY KEY, title TEXT, date TEXT, status TEXT, description TEXT, tags TEXT, body TEXT);
INSERT INTO posts VALUES ('from-sql', 'From SQL', '2026-12-01', 'published', 'SQL demo', 'demo', 'Loaded from SQL.');
