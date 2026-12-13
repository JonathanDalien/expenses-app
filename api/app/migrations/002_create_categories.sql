CREATE TABLE categories (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name TEXT NOT NULL UNIQUE CHECK (length(trim(name)) > 0),
    position INTEGER NOT NULL UNIQUE
);

INSERT INTO categories (name, position) VALUES
    ('Lebensmittel', 1),
    ('Wohnen', 2),
    ('Mobilität', 3),
    ('Freizeit', 4),
    ('Gesundheit', 5),
    ('Sonstiges', 6);

ALTER TABLE expenses
    ADD COLUMN category_id BIGINT REFERENCES categories (id);
