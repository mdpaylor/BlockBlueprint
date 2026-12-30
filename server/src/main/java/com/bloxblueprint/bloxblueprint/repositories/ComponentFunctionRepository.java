package com.bloxblueprint.bloxblueprint.repositories;

import com.bloxblueprint.bloxblueprint.entities.ComponentFunction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ComponentFunctionRepository extends JpaRepository<ComponentFunction, Long> {

    // The function only if it belongs to this component.
    Optional<ComponentFunction> findByIdAndComponent_Id(long id, long componentId);

    List<ComponentFunction> findAllByComponent_IdOrderByCreatedAtAscIdAsc(long componentId);

    // Functions of several components at once (duplicating a subtree).
    List<ComponentFunction> findAllByComponent_IdIn(Collection<Long> componentIds);

    // Bulk delete; the database cascades to child functions (V2).
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM ComponentFunction f WHERE f.id = :id")
    void deleteByIdBulk(@Param("id") long id);
}
