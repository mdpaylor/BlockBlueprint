package com.bloxblueprint.bloxblueprint.dtos.component;

import com.bloxblueprint.bloxblueprint.entities.ComponentLink;

/**
 * A link seen from one component.
 *
 * @param direction OUTGOING when this component created the link ("this USES component"),
 *                  INCOMING when another component points at this one ("component USES this")
 * @param component the component on the other end
 */
public record ComponentLinkDto(
        long id,
        ComponentLink.ComponentLinkRelationshipType relationshipType,
        Direction direction,
        ComponentRefDto component
) {
    public enum Direction {
        OUTGOING, INCOMING
    }

    /** The link as seen from the component with id {@code viewerId}. */
    public static ComponentLinkDto from(ComponentLink link, long viewerId) {
        boolean outgoing = link.getFromComponent().getId() == viewerId;
        return new ComponentLinkDto(
                link.getId(),
                link.getRelationshipType(),
                outgoing ? Direction.OUTGOING : Direction.INCOMING,
                ComponentRefDto.from(outgoing ? link.getToComponent() : link.getFromComponent())
        );
    }
}
