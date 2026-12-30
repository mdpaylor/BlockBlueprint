package com.bloxblueprint.bloxblueprint.repositories;

import com.bloxblueprint.bloxblueprint.entities.ComponentLink;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface ComponentLinkRepository extends JpaRepository<ComponentLink, Long> {

    // Links in both directions, with both ends loaded.
    @Query("""
        SELECT l FROM ComponentLink l
        JOIN FETCH l.fromComponent
        JOIN FETCH l.toComponent
        WHERE l.fromComponent.id = :componentId OR l.toComponent.id = :componentId
        ORDER BY l.id
    """)
    List<ComponentLink> findAllInvolving(@Param("componentId") long componentId);

    // Links going out of any of these components, with both ends loaded (duplicating a subtree).
    @Query("""
        SELECT l FROM ComponentLink l
        JOIN FETCH l.fromComponent
        JOIN FETCH l.toComponent
        WHERE l.fromComponent.id IN :componentIds
        ORDER BY l.id
    """)
    List<ComponentLink> findAllFrom(@Param("componentIds") Collection<Long> componentIds);

    boolean existsByFromComponent_IdAndToComponent_IdAndRelationshipType(
            long fromComponentId,
            long toComponentId,
            ComponentLink.ComponentLinkRelationshipType relationshipType
    );
}
