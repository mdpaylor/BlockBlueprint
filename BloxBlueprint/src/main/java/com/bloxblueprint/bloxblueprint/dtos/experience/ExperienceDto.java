package com.bloxblueprint.bloxblueprint.dtos.experience;

import com.bloxblueprint.bloxblueprint.entities.Experience;

import java.time.LocalDateTime;

/**
 * An experience as shown on the Experiences page: used for both the card list
 * and the detail view.
 */
public record ExperienceDto(
        long id,
        String title,
        String description,
        String imageUrl,
        Experience.ExperienceStatus status,
        // Version of the most recently released update, or null if none.
        String currentVersion,
        LocalDateTime createdAt,
        // updated_at, falling back to created_at before the first edit.
        LocalDateTime lastUpdated,
        long componentCount,
        long taskCount,
        long updateCount,
        long tagCount
) {
}
