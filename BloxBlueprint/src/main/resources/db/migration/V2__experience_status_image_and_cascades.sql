-- Experiences page (#15): card image and lifecycle status.
ALTER TABLE experiences
    ADD COLUMN image_url VARCHAR(512),
    ADD COLUMN status VARCHAR(11) NOT NULL DEFAULT 'PLANNED',
    ADD CONSTRAINT chk_experiences_status
        CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'LIVE'));

-- Give every foreign key an ON DELETE rule so an experience (and later a
-- single component, task, update or tag) can be deleted. Some constraint names
-- in V1 were auto-generated, so look each one up by table + column, then
-- recreate it under the same name with the new rule.
CREATE FUNCTION pg_temp.set_fk_on_delete(
    tbl TEXT, col TEXT, ref_tbl TEXT, on_delete TEXT
) RETURNS VOID AS $$
DECLARE
    fk_name TEXT;
BEGIN
    SELECT c.conname INTO fk_name
    FROM pg_constraint c
    JOIN pg_attribute a
      ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
    WHERE c.contype = 'f'
      AND c.conrelid = tbl::regclass
      AND a.attname = col;

    IF fk_name IS NULL THEN
        RAISE EXCEPTION 'No foreign key found on %.%', tbl, col;
    END IF;

    EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', tbl, fk_name);
    EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I (id) ON DELETE %s',
        tbl, fk_name, col, ref_tbl, on_delete
    );
END;
$$ LANGUAGE plpgsql;

-- Everything owned by an experience goes with it.
SELECT pg_temp.set_fk_on_delete('components',    'experience_id', 'experiences', 'CASCADE');
SELECT pg_temp.set_fk_on_delete('updates',       'experience_id', 'experiences', 'CASCADE');
SELECT pg_temp.set_fk_on_delete('tasks',         'experience_id', 'experiences', 'CASCADE');
SELECT pg_temp.set_fk_on_delete('monetizations', 'experience_id', 'experiences', 'CASCADE');
SELECT pg_temp.set_fk_on_delete('tags',          'experience_id', 'experiences', 'CASCADE');
SELECT pg_temp.set_fk_on_delete('notes',         'experience_id', 'experiences', 'CASCADE');

-- Parts of a component go with the component.
SELECT pg_temp.set_fk_on_delete('components',          'parent_component_id', 'components',          'CASCADE');
SELECT pg_temp.set_fk_on_delete('component_functions', 'component_id',        'components',          'CASCADE');
SELECT pg_temp.set_fk_on_delete('component_functions', 'parent_function_id',  'component_functions', 'CASCADE');
SELECT pg_temp.set_fk_on_delete('component_links',     'from_component_id',   'components',          'CASCADE');
SELECT pg_temp.set_fk_on_delete('component_links',     'to_component_id',     'components',          'CASCADE');

-- Join rows go with either side.
SELECT pg_temp.set_fk_on_delete('task_tags',      'task_id',      'tasks',      'CASCADE');
SELECT pg_temp.set_fk_on_delete('task_tags',      'tag_id',       'tags',       'CASCADE');
SELECT pg_temp.set_fk_on_delete('component_tags', 'component_id', 'components', 'CASCADE');
SELECT pg_temp.set_fk_on_delete('component_tags', 'tag_id',       'tags',       'CASCADE');

-- Optional references: keep the row, drop the link.
SELECT pg_temp.set_fk_on_delete('tasks',         'update_id',    'updates',    'SET NULL');
SELECT pg_temp.set_fk_on_delete('monetizations', 'component_id', 'components', 'SET NULL');
SELECT pg_temp.set_fk_on_delete('notes',         'component_id', 'components', 'SET NULL');
SELECT pg_temp.set_fk_on_delete('notes',         'task_id',      'tasks',      'SET NULL');
