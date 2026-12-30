-- Components page (#16): lifecycle status shown on each component.
-- Existing components are treated as already in use.
ALTER TABLE components
    ADD COLUMN status VARCHAR(10) NOT NULL DEFAULT 'ACTIVE',
    ADD CONSTRAINT chk_components_status
        CHECK (status IN ('ACTIVE', 'DEPRECATED', 'PLANNED'));
