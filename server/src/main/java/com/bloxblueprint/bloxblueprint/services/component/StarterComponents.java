package com.bloxblueprint.bloxblueprint.services.component;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The Explorer tree of a new Roblox Studio place, created for every new
 * experience. This is the one list to change. V5__backfill_starter_components.sql
 * holds a snapshot copy for experiences that existed before seeding.
 */
public final class StarterComponents {

    /**
     * @param parentTitle title of an earlier entry; null for a top-level service
     * @param deletable   false for the parts Studio won't let you delete; those
     *                    also can't change type or be moved
     */
    public record StarterComponent(String title, String type, String parentTitle, boolean deletable) {}

    /** Parents always come before their children. */
    public static final List<StarterComponent> ALL = List.of(
            // Services, in Studio's Explorer order.
            service("Workspace"),
            service("Players"),
            service("Lighting"),
            service("MaterialService"),
            service("ReplicatedFirst"),
            service("ReplicatedStorage"),
            service("ServerScriptService"),
            service("ServerStorage"),
            service("StarterGui"),
            service("StarterPack"),
            service("StarterPlayer"),
            service("Teams"),
            service("SoundService"),
            service("TextChatService"),

            // Workspace
            new StarterComponent("Camera", "Camera", "Workspace", false),
            new StarterComponent("Terrain", "Terrain", "Workspace", false),
            new StarterComponent("SpawnLocation", "SpawnLocation", "Workspace", true),
            new StarterComponent("Decal", "Decal", "SpawnLocation", true),
            new StarterComponent("Baseplate", "Part", "Workspace", true),
            new StarterComponent("Texture", "Texture", "Baseplate", true),

            // Lighting
            new StarterComponent("Atmosphere", "Atmosphere", "Lighting", true),
            new StarterComponent("Sky", "Sky", "Lighting", true),
            new StarterComponent("Bloom", "BloomEffect", "Lighting", true),
            new StarterComponent("DepthOfField", "DepthOfFieldEffect", "Lighting", true),
            new StarterComponent("SunRays", "SunRaysEffect", "Lighting", true),

            // StarterPlayer
            new StarterComponent("StarterCharacterScripts", "StarterCharacterScripts", "StarterPlayer", false),
            new StarterComponent("StarterPlayerScripts", "StarterPlayerScripts", "StarterPlayer", false),

            // TextChatService
            new StarterComponent("ChatWindowConfiguration", "ChatWindowConfiguration", "TextChatService", false),
            new StarterComponent("ChatInputBarConfiguration", "ChatInputBarConfiguration", "TextChatService", false),
            new StarterComponent("ChannelTabsConfiguration", "ChannelTabsConfiguration", "TextChatService", false),
            new StarterComponent("BubbleChatConfiguration", "BubbleChatConfiguration", "TextChatService", true),
            new StarterComponent("UICorner", "UICorner", "BubbleChatConfiguration", true),
            new StarterComponent("UIGradient", "UIGradient", "BubbleChatConfiguration", true),
            new StarterComponent("UIPadding", "UIPadding", "BubbleChatConfiguration", true),
            new StarterComponent("ImageLabel", "ImageLabel", "BubbleChatConfiguration", true)
    );

    /** Types of the top-level services; an experience with any of them counts as seeded. */
    public static final Set<String> SERVICE_TYPES = ALL.stream()
            .filter(c -> c.parentTitle() == null)
            .map(StarterComponent::type)
            .collect(Collectors.toUnmodifiableSet());

    private static StarterComponent service(String name) {
        return new StarterComponent(name, name, null, false);
    }

    static {
        // Catch a typo or reordering at startup rather than as a null parent.
        Set<String> seen = new HashSet<>();
        for (StarterComponent c : ALL) {
            if (c.parentTitle() != null && !seen.contains(c.parentTitle()))
                throw new IllegalStateException(c.title() + " is listed before its parent " + c.parentTitle());
            if (!seen.add(Objects.requireNonNull(c.title())))
                throw new IllegalStateException("Duplicate starter title " + c.title());
        }
    }

    private StarterComponents() {}
}
