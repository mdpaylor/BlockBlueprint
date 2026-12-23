package com.bloxblueprint.bloxblueprint.dtos.experience;

import com.bloxblueprint.bloxblueprint.entities.Experience;

import java.time.LocalDateTime;

/**
 * One row of ExperienceRepository's card query: the experience's own columns
 * plus its child counts, loaded in a single query.
 */
public record ExperienceRow(
        long id,
        String title,
        String description,
        String imageUrl,
        Experience.ExperienceStatus status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt,
        long componentCount,
        long taskCount,
        long updateCount,
        long tagCount
) {
}
