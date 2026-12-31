-- Starter Roblox tree (#41) for experiences created before seeding existed.
-- New experiences get it from StarterComponents.java; this is a snapshot of
-- that list. Experiences that already have any of the services are skipped,
-- so nothing is duplicated.

CREATE TEMPORARY TABLE starter_components (
    title        VARCHAR(255) NOT NULL,
    c_type       VARCHAR(255) NOT NULL,
    parent_title VARCHAR(255),
    is_deletable BOOLEAN      NOT NULL,
    depth        INT          NOT NULL
) ON COMMIT DROP;

INSERT INTO starter_components (title, c_type, parent_title, is_deletable, depth) VALUES
    -- Services
    ('Workspace',                 'Workspace',                 NULL,                      FALSE, 0),
    ('Players',                   'Players',                   NULL,                      FALSE, 0),
    ('Lighting',                  'Lighting',                  NULL,                      FALSE, 0),
    ('MaterialService',           'MaterialService',           NULL,                      FALSE, 0),
    ('ReplicatedFirst',           'ReplicatedFirst',           NULL,                      FALSE, 0),
    ('ReplicatedStorage',         'ReplicatedStorage',         NULL,                      FALSE, 0),
    ('ServerScriptService',       'ServerScriptService',       NULL,                      FALSE, 0),
    ('ServerStorage',             'ServerStorage',             NULL,                      FALSE, 0),
    ('StarterGui',                'StarterGui',                NULL,                      FALSE, 0),
    ('StarterPack',               'StarterPack',               NULL,                      FALSE, 0),
    ('StarterPlayer',             'StarterPlayer',             NULL,                      FALSE, 0),
    ('Teams',                     'Teams',                     NULL,                      FALSE, 0),
    ('SoundService',              'SoundService',              NULL,                      FALSE, 0),
    ('TextChatService',           'TextChatService',           NULL,                      FALSE, 0),
    -- Workspace
    ('Camera',                    'Camera',                    'Workspace',               FALSE, 1),
    ('Terrain',                   'Terrain',                   'Workspace',               FALSE, 1),
    ('SpawnLocation',             'SpawnLocation',             'Workspace',               TRUE,  1),
    ('Decal',                     'Decal',                     'SpawnLocation',           TRUE,  2),
    ('Baseplate',                 'Part',                      'Workspace',               TRUE,  1),
    ('Texture',                   'Texture',                   'Baseplate',               TRUE,  2),
    -- Lighting
    ('Atmosphere',                'Atmosphere',                'Lighting',                TRUE,  1),
    ('Sky',                       'Sky',                       'Lighting',                TRUE,  1),
    ('Bloom',                     'BloomEffect',               'Lighting',                TRUE,  1),
    ('DepthOfField',              'DepthOfFieldEffect',        'Lighting',                TRUE,  1),
    ('SunRays',                   'SunRaysEffect',             'Lighting',                TRUE,  1),
    -- StarterPlayer
    ('StarterCharacterScripts',   'StarterCharacterScripts',   'StarterPlayer',           FALSE, 1),
    ('StarterPlayerScripts',      'StarterPlayerScripts',      'StarterPlayer',           FALSE, 1),
    -- TextChatService
    ('ChatWindowConfiguration',   'ChatWindowConfiguration',   'TextChatService',         FALSE, 1),
    ('ChatInputBarConfiguration', 'ChatInputBarConfiguration', 'TextChatService',         FALSE, 1),
    ('ChannelTabsConfiguration',  'ChannelTabsConfiguration',  'TextChatService',         FALSE, 1),
    ('BubbleChatConfiguration',   'BubbleChatConfiguration',   'TextChatService',         TRUE,  1),
    ('UICorner',                  'UICorner',                  'BubbleChatConfiguration', TRUE,  2),
    ('UIGradient',                'UIGradient',                'BubbleChatConfiguration', TRUE,  2),
    ('UIPadding',                 'UIPadding',                 'BubbleChatConfiguration', TRUE,  2),
    ('ImageLabel',                'ImageLabel',                'BubbleChatConfiguration', TRUE,  2);

-- Experiences with none of the services.
CREATE TEMPORARY TABLE backfill_experiences ON COMMIT DROP AS
SELECT e.id
FROM experiences e
WHERE NOT EXISTS (
    SELECT 1
    FROM components c
    WHERE c.experience_id = e.id
      AND c.c_type IN (SELECT c_type FROM starter_components WHERE depth = 0)
);

-- Rows created here, so children only ever attach to a parent this migration made.
CREATE TEMPORARY TABLE seeded (
    id            BIGINT       NOT NULL,
    experience_id BIGINT       NOT NULL,
    title         VARCHAR(255) NOT NULL
) ON COMMIT DROP;

WITH inserted AS (
    INSERT INTO components (title, c_type, status, is_deletable, experience_id, parent_component_id)
    SELECT s.title, s.c_type, 'ACTIVE', s.is_deletable, b.id, NULL
    FROM backfill_experiences b
    CROSS JOIN starter_components s
    WHERE s.depth = 0
    RETURNING id, experience_id, title
)
INSERT INTO seeded SELECT id, experience_id, title FROM inserted;

DO $$
DECLARE
    lvl INT;
BEGIN
    FOR lvl IN 1..(SELECT MAX(depth) FROM starter_components) LOOP
        WITH inserted AS (
            INSERT INTO components (title, c_type, status, is_deletable, experience_id, parent_component_id)
            SELECT s.title, s.c_type, 'ACTIVE', s.is_deletable, p.experience_id, p.id
            FROM starter_components s
            JOIN seeded p ON p.title = s.parent_title
            WHERE s.depth = lvl
            RETURNING id, experience_id, title
        )
        INSERT INTO seeded SELECT id, experience_id, title FROM inserted;
    END LOOP;
END $$;
