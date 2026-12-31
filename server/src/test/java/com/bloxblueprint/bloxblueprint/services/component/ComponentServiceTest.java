package com.bloxblueprint.bloxblueprint.services.component;

import com.bloxblueprint.bloxblueprint.dtos.component.ComponentLinkRequestDto;
import com.bloxblueprint.bloxblueprint.dtos.component.ComponentRequestDto;
import com.bloxblueprint.bloxblueprint.dtos.component.ComponentSummaryDto;
import com.bloxblueprint.bloxblueprint.dtos.component.ComponentDetailDto;
import com.bloxblueprint.bloxblueprint.entities.Component;
import com.bloxblueprint.bloxblueprint.entities.ComponentFunction;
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
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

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
    private ComponentFunctionRepository componentFunctionRepository;
    private ComponentLinkRepository componentLinkRepository;
    private TagRepository tagRepository;
    private ComponentService componentService;
    private Experience experience;

    @BeforeEach
    void setUp() {
        componentRepository = mock(ComponentRepository.class);
        componentFunctionRepository = mock(ComponentFunctionRepository.class);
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

    // ---------- Starter structure ----------

    @Test
    void seedsTheStarterStructure() {
        when(componentRepository.save(any(Component.class))).thenAnswer(call -> call.getArgument(0));

        componentService.createStarterComponents(experience);

        ArgumentCaptor<Component> saved = ArgumentCaptor.forClass(Component.class);
        verify(componentRepository, times(StarterComponents.ALL.size())).save(saved.capture());
        assertThat(saved.getAllValues())
                .extracting(Component::getTitle, Component::getType,
                        c -> c.getParent() != null ? c.getParent().getTitle() : null,
                        Component::isDeletable)
                .containsExactlyElementsOf(StarterComponents.ALL.stream()
                        .map(s -> tuple(s.title(), s.type(), s.parentTitle(), s.deletable()))
                        .toList());
        assertThat(saved.getAllValues()).allSatisfy(c -> {
            assertThat(c.getExperience()).isSameAs(experience);
            assertThat(c.getStatus()).isEqualTo(Component.ComponentStatus.ACTIVE);
            assertThat(c.getDescription()).isNull();
            assertThat(c.getTags()).isEmpty();
        });

        // The shape issue #41 asks for: 14 top-level services, player scripts under StarterPlayer.
        assertThat(saved.getAllValues())
                .filteredOn(c -> c.getParent() == null)
                .extracting(Component::getType)
                .containsExactly("Workspace", "Players", "Lighting", "MaterialService", "ReplicatedFirst",
                        "ReplicatedStorage", "ServerScriptService", "ServerStorage", "StarterGui",
                        "StarterPack", "StarterPlayer", "Teams", "SoundService", "TextChatService");
        assertThat(saved.getAllValues())
                .filteredOn(c -> c.getParent() != null && c.getParent().getTitle().equals("StarterPlayer"))
                .extracting(Component::getType)
                .containsExactlyInAnyOrder("StarterPlayerScripts", "StarterCharacterScripts");
    }

    @Test
    void doesNotSeedAnExperienceTwice() {
        when(componentRepository.existsByExperience_IdAndTypeIn(EXPERIENCE_ID, StarterComponents.SERVICE_TYPES))
                .thenReturn(true);

        componentService.createStarterComponents(experience);

        verify(componentRepository, never()).save(any());
    }

    // ---------- Core components ----------

    @Test
    void componentsAreDeletableByDefault() {
        assertThat(new Component().isDeletable()).isTrue();
    }

    @Test
    void rejectsChangingTheTypeOfACoreComponent() {
        Component workspace = core(1, "Workspace", null);

        assertThatThrownBy(() -> componentService.updateComponent(
                experience, workspace, request("Folder", null, null)))
                .isInstanceOfSatisfying(FieldValidationException.class, e ->
                        assertThat(e.getField()).isEqualTo("type"));
    }

    @Test
    void rejectsMovingACoreComponent() {
        Component workspace = core(1, "Workspace", null);
        Component camera = core(2, "Camera", workspace);
        Component folder = component(3, "Folder", null);
        stubFind(folder);

        assertThatThrownBy(() -> componentService.updateComponent(
                experience, camera, request("Camera", folder.getId(), null)))
                .isInstanceOfSatisfying(FieldValidationException.class, e ->
                        assertThat(e.getField()).isEqualTo("parentId"));
    }

    @Test
    void stillRenamesACoreComponent() {
        Component workspace = core(1, "Workspace", null);

        componentService.updateComponent(experience, workspace, request("Workspace", null, null));

        assertThat(workspace.getTitle()).isEqualTo("Workspace title");
    }

    @Test
    void refusesToDeleteACoreComponent() {
        Component workspace = core(1, "Workspace", null);

        assertThat(componentService.deleteComponent(workspace)).isFalse();
        verify(componentRepository, never()).deleteByIdBulk(anyLong());
    }

    // ---------- Duplicate ----------

    @Test
    void duplicatesTheSubtreeWithItsFunctionsAndLinks() {
        Component folder = component(1, "Folder", null);
        Component script = component(2, "Script", folder);
        Component module = component(3, "ModuleScript", null); // outside the subtree
        when(componentRepository.findAllByExperienceIdWithTags(EXPERIENCE_ID))
                .thenReturn(List.of(folder, script, module));

        AtomicLong nextId = new AtomicLong(100);
        when(componentRepository.save(any(Component.class))).thenAnswer(call -> {
            Component saved = call.getArgument(0);
            saved.setId(nextId.getAndIncrement());
            return saved;
        });
        when(componentFunctionRepository.save(any(ComponentFunction.class))).thenAnswer(call -> {
            ComponentFunction saved = call.getArgument(0);
            saved.setId(nextId.getAndIncrement());
            return saved;
        });

        // The child function comes back first: its parent must still be copied before it.
        ComponentFunction start = function(10, script, null);
        ComponentFunction step = function(11, script, start);
        when(componentFunctionRepository.findAllByComponent_IdIn(anyCollection()))
                .thenReturn(List.of(step, start));
        when(componentLinkRepository.findAllFrom(anyCollection()))
                .thenReturn(List.of(link(20, script, module), link(21, script, folder)));

        ComponentDetailDto copy = componentService.duplicateComponent(experience, folder);

        ArgumentCaptor<Component> components = ArgumentCaptor.forClass(Component.class);
        verify(componentRepository, times(2)).save(components.capture());
        Component folderCopy = components.getAllValues().get(0);
        Component scriptCopy = components.getAllValues().get(1);
        assertThat(copy.id()).isEqualTo(folderCopy.getId());
        assertThat(folderCopy.getTitle()).isEqualTo("Folder 1 (Copy)");
        assertThat(folderCopy.getParent()).isNull();
        assertThat(scriptCopy.getTitle()).isEqualTo("Script 2");
        assertThat(scriptCopy.getParent()).isSameAs(folderCopy);

        ArgumentCaptor<ComponentFunction> functions = ArgumentCaptor.forClass(ComponentFunction.class);
        verify(componentFunctionRepository, times(2)).save(functions.capture());
        assertThat(functions.getAllValues())
                .extracting(ComponentFunction::getTitle)
                .containsExactly("start", "step");
        assertThat(functions.getAllValues()).allMatch(f -> f.getComponent() == scriptCopy);
        assertThat(functions.getAllValues().get(1).getParentFunction()).isSameAs(functions.getAllValues().get(0));

        // A link into the copied subtree points at the copy; one outside keeps its target.
        ArgumentCaptor<ComponentLink> links = ArgumentCaptor.forClass(ComponentLink.class);
        verify(componentLinkRepository, times(2)).save(links.capture());
        assertThat(links.getAllValues())
                .extracting(ComponentLink::getFromComponent, ComponentLink::getToComponent)
                .containsExactly(tuple(scriptCopy, module), tuple(scriptCopy, folderCopy));
    }

    @Test
    void rejectsDuplicatingARobloxService() {
        Component workspace = component(1, "Workspace", null);

        assertThatThrownBy(() -> componentService.duplicateComponent(experience, workspace))
                .isInstanceOfSatisfying(ResponseStatusException.class, e ->
                        assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(componentRepository, never()).save(any());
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

    private Component core(long id, String type, Component parent) {
        Component component = component(id, type, parent);
        component.setDeletable(false);
        return component;
    }

    private static ComponentFunction function(long id, Component component, ComponentFunction parent) {
        ComponentFunction function = new ComponentFunction();
        function.setId(id);
        function.setTitle(parent == null ? "start" : "step");
        function.setComponent(component);
        function.setParentFunction(parent);
        return function;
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
