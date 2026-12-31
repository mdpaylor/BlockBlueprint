package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * One row of the component list. The list is flat: build the tree from
 * {@code parentId}.
 *
 * @param matches false for a parent folder that is only included so a filtered
 *                tree still shows where its matching children live
 * @param deletable false for core Roblox components (services, Camera, ...), which
 *                  also can't change type or be moved
 */
public record ComponentSummaryDto(
        long id,
        String title,
        String type,
        Component.ComponentStatus status,
        Long parentId,
        List<TagDto> tags,
        int childCount,
        LocalDateTime lastUpdated,
        boolean matches,
        boolean deletable
) {
}
