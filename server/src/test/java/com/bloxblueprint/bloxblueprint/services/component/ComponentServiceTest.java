package com.bloxblueprint.bloxblueprint.services.component;

import com.bloxblueprint.bloxblueprint.dtos.component.ComponentLinkRequestDto;
import com.bloxblueprint.bloxblueprint.dtos.component.ComponentRequestDto;
import com.bloxblueprint.bloxblueprint.dtos.component.ComponentSummaryDto;
import com.bloxblueprint.bloxblueprint.entities.Component;
import com.bloxblueprint.bloxblueprint.entities.ComponentLink;
import com.bloxblueprint.bloxblueprint.entities.Experience;
import com.bloxblueprint.bloxblueprint.entities.Tag;
import com.bloxblueprint.bloxblueprint.exceptions.FieldValidationException;
import com.bloxblueprint.bloxblueprint.repositories.ComponentFunctionRepository;
import com.bloxblueprint.bloxblueprint.repositories.ComponentLinkRepository;
import com.bloxblueprint.bloxblueprint.repositories.ComponentRepository;
import com.bloxblueprint.bloxblueprint.repositories.TagRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static com.bloxblueprint.bloxblueprint.entities.ComponentLink.ComponentLinkRelationshipType.USES;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

class ComponentServiceTest {
    private static final long EXPERIENCE_ID = 1L;

    private ComponentRepository componentRepository;
    private ComponentLinkRepository componentLinkRepository;
    private TagRepository tagRepository;
    private ComponentService componentService;
    private Experience experience;

    @BeforeEach
    void setUp() {
        componentRepository = mock(ComponentRepository.class);
        ComponentFunctionRepository componentFunctionRepository = mock(ComponentFunctionRepository.class);
        componentLinkRepository = mock(ComponentLinkRepository.class);
        tagRepository = mock(TagRepository.class);
        componentService = new ComponentService(
                componentRepository, componentFunctionRepository, componentLinkRepository, tagRepository);

        experience = new Experience();
        experience.setId(EXPERIENCE_ID);

        when(componentRepository.findByIdAndExperience_Id(anyLong(), anyLong())).thenReturn(Optional.empty());
        when(componentRepository.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
    }

    // ---------- Parent ----------

    @Test
    void rejectsAParentFromAnotherExperience() {
        // Not found within this experience, whether it exists elsewhere or not.
        assertThatThrownBy(() -> componentService.createComponent(experience, request("Script", 99L, null)))
                .isInstanceOfSatisfying(FieldValidationException.class, e ->
                        assertThat(e.getField()).isEqualTo("parentId"));
    }

    @Test
    void rejectsMovingAComponentInsideItsOwnChild() {
        Component folder = component(1, "Folder", null);
        Component child = component(2, "Script", folder);
        stubFind(child);

        assertThatThrownBy(() -> componentService.updateComponent(
                experience, folder, request("Folder", child.getId(), null)))
                .isInstanceOfSatisfying(FieldValidationException.class, e ->
                        assertThat(e.getField()).isEqualTo("parentId"));
    }

    @Test
    void rejectsMakingAComponentItsOwnParent() {
        Component folder = component(1, "Folder", null);
        stubFind(folder);

        assertThatThrownBy(() -> componentService.updateComponent(
                experience, folder, request("Folder", folder.getId(), null)))
                .isInstanceOf(FieldValidationException.class);
    }

    // ---------- Tags ----------

    @Test
    void rejectsATagFromAnotherExperience() {
        Component script = component(1, "Script", null);
        Tag own = new Tag();
        own.setId(10L);
        // Asked for 10 and 20; only 10 belongs to this experience.
        when(tagRepository.findAllByIdInAndExperience_Id(anyCollection(), eq(EXPERIENCE_ID)))
                .thenReturn(List.of(own));

        assertThatThrownBy(() -> componentService.setTags(experience, script, List.of(10L, 20L)))
                .isInstanceOfSatisfying(FieldValidationException.class, e ->
                        assertThat(e.getField()).isEqualTo("tagIds"));
        verify(componentRepository, never()).saveAndFlush(any());
    }

    // ---------- Links ----------

    @Test
    void rejectsLinkingAComponentToItself() {
        Component script = component(1, "Script", null);
        stubFind(script);

        assertThatThrownBy(() -> componentService.createLink(
                experience, script, new ComponentLinkRequestDto(script.getId(), USES)))
                .isInstanceOfSatisfying(FieldValidationException.class, e ->
                        assertThat(e.getField()).isEqualTo("toComponentId"));
    }

    @Test
    void rejectsADuplicateLinkWith409() {
        Component script = component(1, "Script", null);
        Component module = component(2, "ModuleScript", null);
        stubFind(module);
        when(componentLinkRepository.existsByFromComponent_IdAndToComponent_IdAndRelationshipType(1L, 2L, USES))
                .thenReturn(true);

        assertThatThrownBy(() -> componentService.createLink(
                experience, script, new ComponentLinkRequestDto(module.getId(), USES)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e ->
                        assertThat(e.getStatusCode()).isEqualTo(HttpStatus.CONFLICT));
        verify(componentLinkRepository, never()).save(any());
    }

    @Test
    void deletesALinkFromItsIncomingSide() {
        Component script = component(1, "Script", null);
        Component module = component(2, "ModuleScript", null);
        ComponentLink link = link(5, script, module);
        when(componentLinkRepository.findById(5L)).thenReturn(Optional.of(link));

        componentService.deleteLink(module, 5L);

        verify(componentLinkRepository).delete(link);
    }

    @Test
    void returns404ForALinkTheComponentIsNotPartOf() {
        Component script = component(1, "Script", null);
        Component module = component(2, "ModuleScript", null);
        Component other = component(3, "Model", null);
        when(componentLinkRepository.findById(5L)).thenReturn(Optional.of(link(5, script, module)));

        assertThatThrownBy(() -> componentService.deleteLink(other, 5L))
                .isInstanceOfSatisfying(ResponseStatusException.class, e ->
                        assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        verify(componentLinkRepository, never()).delete(any());
    }

    // ---------- List ----------

    @Test
    void aFilteredListIncludesTheAncestorsOfEachMatch() {
        Component systems = component(1, "Folder", null);
        Component economy = component(2, "Folder", systems);
        Component handler = component(3, "Script", economy);
        Component model = component(4, "Model", null);
        when(componentRepository.findAllByExperienceIdWithTags(EXPERIENCE_ID))
                .thenReturn(List.of(systems, economy, handler, model));

        List<ComponentSummaryDto> result =
                componentService.getComponents(experience, List.of("script"), null, null, "title");

        assertThat(result)
                .extracting(ComponentSummaryDto::id, ComponentSummaryDto::matches)
                .containsExactlyInAnyOrder(
                        tuple(1L, false), tuple(2L, false), tuple(3L, true));
        assertThat(result)
                .filteredOn(c -> c.id() == 2L)
                .singleElement()
                .satisfies(c -> {
                    assertThat(c.parentId()).isEqualTo(1L);
                    assertThat(c.childCount()).isEqualTo(1);
                });
    }

    @Test
    void anUnfilteredListReturnsEverythingAsMatching() {
        Component folder = component(1, "Folder", null);
        Component script = component(2, "Script", folder);
        when(componentRepository.findAllByExperienceIdWithTags(EXPERIENCE_ID))
                .thenReturn(List.of(folder, script));

        assertThat(componentService.getComponents(experience, null, null, "  ", null))
                .allMatch(ComponentSummaryDto::matches)
                .hasSize(2);
    }

    // ---------- Helpers ----------

    private void stubFind(Component component) {
        when(componentRepository.findByIdAndExperience_Id(component.getId(), EXPERIENCE_ID))
                .thenReturn(Optional.of(component));
    }

    private Component component(long id, String type, Component parent) {
        Component component = new Component();
        component.setId(id);
        component.setTitle(type + " " + id);
        component.setType(type);
        component.setStatus(Component.ComponentStatus.ACTIVE);
        component.setExperience(experience);
        component.setParent(parent);
        component.setCreatedAt(LocalDateTime.now().minusDays(id));
        return component;
    }

    private static ComponentLink link(long id, Component from, Component to) {
        ComponentLink link = new ComponentLink();
        link.setId(id);
        link.setFromComponent(from);
        link.setToComponent(to);
        link.setRelationshipType(USES);
        return link;
    }

    private static ComponentRequestDto request(String type, Long parentId, List<Long> tagIds) {
        return new ComponentRequestDto(type + " title", null, type, null, parentId, tagIds);
    }
}
