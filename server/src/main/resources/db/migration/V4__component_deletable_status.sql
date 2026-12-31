-- Components page (#16): lifecycle status shown on each component.
-- Existing components are treated as already in use.
ALTER TABLE components
    ADD COLUMN is_deletable BOOLEAN NOT NULL DEFAULT TRUE;
