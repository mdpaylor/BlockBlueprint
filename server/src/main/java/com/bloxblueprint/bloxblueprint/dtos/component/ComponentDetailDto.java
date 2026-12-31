package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.Component;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Everything the component detail panel shows.
 *
 * @param breadcrumb ancestors from the top-level component down to the direct
 *                   parent (empty for a top-level component); the component
 *                   itself is not included
 * @param links      links in both directions; see {@link ComponentLinkDto#direction()}
 * @param deletable  false for core Roblox components, which also can't change type or be moved
 */
public record ComponentDetailDto(
        long id,
        String title,
        String description,
        String type,
        Component.ComponentStatus status,
        Long parentId,
        List<ComponentRefDto> breadcrumb,
        List<TagDto> tags,
        List<ComponentFunctionDto> functions,
        List<ComponentLinkDto> links,
        LocalDateTime createdAt,
        LocalDateTime lastUpdated,
        boolean deletable
) {
}
