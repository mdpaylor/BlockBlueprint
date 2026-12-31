package com.bloxblueprint.bloxblueprint.services.component;

import com.bloxblueprint.bloxblueprint.dtos.component.*;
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
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * Components of an experience, plus the functions and links that hang off
 * them. Every method takes an {@link Experience} the caller has already been
 * checked to own (ExperienceAccessService); components are always looked up
 * within that experience, so ids from someone else's experience are 404s.
 */
@Service
@AllArgsConstructor
public class ComponentService {
    private ComponentRepository componentRepository;
    private ComponentFunctionRepository componentFunctionRepository;
    private ComponentLinkRepository componentLinkRepository;
    private TagRepository tagRepository;

    // ---------- Lookups ----------

    /** The component if it belongs to this experience; otherwise 404. */
    public Component requireComponent(Experience experience, long componentId) {
        return componentRepository
                .findByIdAndExperience_Id(componentId, experience.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Component not found"));
    }

    // ---------- Components ----------

    /**
     * Flat list of the experience's components; build the tree from parentId.
     * <p>
     * When any filter is given, each matching component comes back together
     * with its ancestors. Ancestors that don't match themselves have
     * {@code matches = false}, so a filtered tree still shows the folders its
     * matches live in.
     *
     * @param types  Roblox class names to keep (case-insensitive); null/empty = all
     * @param tagId  only components with this tag; null = all
     * @param search matches title or description, case-insensitive; null/blank = all
     * @param sort   "updated" (default, newest first), "title" (A–Z) or "created" (newest first)
     */
    @Transactional(readOnly = true)
    public List<ComponentSummaryDto> getComponents(
            Experience experience,
            List<String> types,
            Long tagId,
            String search,
            String sort
    ) {
        List<Component> all = componentRepository.findAllByExperienceIdWithTags(experience.getId());

        Map<Long, Integer> childCounts = new HashMap<>();
        for (Component component : all)
            if (component.getParent() != null)
                childCounts.merge(component.getParent().getId(), 1, Integer::sum);

        Predicate<Component> filter = buildFilter(types, tagId, search);
        Set<Long> matchingIds = all.stream()
                .filter(filter)
                .map(Component::getId)
                .collect(Collectors.toSet());

        // Matches plus every ancestor of a match. Without filters, everything matches.
        Map<Long, Component> byId = all.stream()
                .collect(Collectors.toMap(Component::getId, c -> c));
        Set<Long> includedIds = new HashSet<>();
        for (long id : matchingIds)
            for (Component c : ancestorsAndSelf(byId.get(id)))
                if (!includedIds.add(c.getId()))
                    break; // the rest of this chain is already included

        return all.stream()
                .filter(c -> includedIds.contains(c.getId()))
                .sorted(comparatorFor(sort))
                .map(c -> toSummary(c, childCounts.getOrDefault(c.getId(), 0),
                        matchingIds.contains(c.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public ComponentDetailDto getComponent(Component component) {
        List<ComponentRefDto> breadcrumb = new ArrayList<>(
                ancestorsAndSelf(component.getParent()).stream()
                        .map(ComponentRefDto::from)
                        .toList());
        Collections.reverse(breadcrumb); // root first

        List<ComponentFunctionDto> functions = componentFunctionRepository
                .findAllByComponent_IdOrderByCreatedAtAscIdAsc(component.getId())
                .stream()
                .map(ComponentFunctionDto::from)
                .toList();

        return new ComponentDetailDto(
                component.getId(),
                component.getTitle(),
                component.getDescription(),
                component.getType(),
                component.getStatus(),
                parentIdOf(component),
                breadcrumb,
                sortedTags(component),
                functions,
                getLinks(component),
                component.getCreatedAt(),
                lastUpdated(component),
                component.isDeletable()
        );
    }

    @Transactional
    public ComponentDetailDto createComponent(Experience experience, ComponentRequestDto request) {
        Component component = new Component();
        component.setExperience(experience);
        applyRequest(experience, component, request);
        component.setStatus(request.status() != null
                ? request.status()
                : Component.ComponentStatus.ACTIVE);

        return getComponent(componentRepository.save(component));
    }

    /**
     * Creates the starter Roblox tree ({@link StarterComponents#ALL}) for a new
     * experience: all ACTIVE, no description, no tags. Does nothing if the
     * experience already has any of the services, so it never seeds twice.
     */
    @Transactional
    public void createStarterComponents(Experience experience) {
        if (componentRepository.existsByExperience_IdAndTypeIn(experience.getId(), StarterComponents.SERVICE_TYPES))
            return;

        Map<String, Component> byTitle = new HashMap<>();
        for (StarterComponents.StarterComponent starter : StarterComponents.ALL) {
            Component component = new Component();
            component.setExperience(experience);
            component.setTitle(starter.title());
            component.setType(starter.type());
            component.setStatus(Component.ComponentStatus.ACTIVE);
            component.setDeletable(starter.deletable());
            component.setParent(starter.parentTitle() != null ? byTitle.get(starter.parentTitle()) : null);

            byTitle.put(starter.title(), componentRepository.save(component));
        }
    }

    @Transactional
    public ComponentDetailDto updateComponent(
            Experience experience,
            Component component,
            ComponentRequestDto request
    ) {
        applyRequest(experience, component, request);
        if (request.status() != null)
            component.setStatus(request.status());

        return getComponent(touch(component));
    }

    /** Replaces the component's tags; an empty list clears them. */
    @Transactional
    public ComponentDetailDto setTags(Experience experience, Component component, List<Long> tagIds) {
        replaceTags(component, resolveTags(experience, tagIds));
        return getComponent(touch(component));
    }

    /**
     * Deletes the component. The database (V2) also deletes its child
     * components, functions, links and tag rows, and unlinks any notes or
     * monetizations that pointed at it.
     */
    @Transactional
    public boolean deleteComponent(Component component) {
        if (!component.isDeletable()) return false;

        componentRepository.deleteByIdBulk(component.getId());

        return true;
    }

    /**
     * Copies the component and everything inside it, like Duplicate in Roblox
     * Studio: the copy sits under the same parent, its title gets " (Copy)",
     * and every copied component keeps its description, type, status, tags and
     * functions (with their nesting). Outgoing links are copied too, pointing
     * at the copy when their target was copied along with it; incoming links
     * from outside are not. All or nothing, in one transaction.
     * <p>
     * Roblox services (and the other parts of a place Studio won't duplicate)
     * are rejected with 400.
     */
    @Transactional
    public ComponentDetailDto duplicateComponent(Experience experience, Component original) {
        if (NON_DUPLICABLE_TYPES.contains(original.getType()))
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, original.getType() + " can't be duplicated");

        // The subtree, parents before children.
        Map<Long, List<Component>> childrenOf = new HashMap<>();
        for (Component c : componentRepository.findAllByExperienceIdWithTags(experience.getId()))
            if (c.getParent() != null)
                childrenOf.computeIfAbsent(c.getParent().getId(), id -> new ArrayList<>()).add(c);

        List<Component> subtree = new ArrayList<>();
        Set<Long> seen = new HashSet<>();
        Deque<Component> queue = new ArrayDeque<>(List.of(original));
        while (!queue.isEmpty()) {
            Component c = queue.poll();
            if (!seen.add(c.getId()))
                continue; // guards against a cycle in bad data
            subtree.add(c);
            queue.addAll(childrenOf.getOrDefault(c.getId(), List.of()));
        }

        // Components. IDENTITY ids are assigned on save, so children can point at their parent's copy.
        Map<Long, Component> copyOf = new HashMap<>();
        for (Component source : subtree) {
            boolean isRoot = source.getId() == original.getId();

            Component copy = new Component();
            copy.setExperience(experience);
            copy.setParent(isRoot ? source.getParent() : copyOf.get(source.getParent().getId()));
            copy.setTitle(isRoot ? copyTitle(source.getTitle()) : source.getTitle());
            copy.setDescription(source.getDescription());
            copy.setType(source.getType());
            copy.setStatus(source.getStatus());
            copy.getTags().addAll(source.getTags());

            copyOf.put(source.getId(), componentRepository.save(copy));
        }

        // Functions, parents before children so each copy can point at its parent's copy.
        Map<Long, ComponentFunction> sourceFunctions = new HashMap<>();
        for (ComponentFunction f : componentFunctionRepository.findAllByComponent_IdIn(copyOf.keySet()))
            sourceFunctions.put(f.getId(), f);

        Map<Long, ComponentFunction> functionCopyOf = new HashMap<>();
        for (ComponentFunction f : sourceFunctions.values())
            copyFunction(f, sourceFunctions, copyOf, functionCopyOf);

        // Outgoing links.
        for (ComponentLink source : componentLinkRepository.findAllFrom(copyOf.keySet())) {
            ComponentLink link = new ComponentLink();
            link.setFromComponent(copyOf.get(source.getFromComponent().getId()));
            link.setToComponent(copyOf.getOrDefault(source.getToComponent().getId(), source.getToComponent()));
            link.setRelationshipType(source.getRelationshipType());
            componentLinkRepository.save(link);
        }

        componentRepository.flush();
        return getComponent(copyOf.get(original.getId()));
    }

    // ---------- Functions ----------

    @Transactional(readOnly = true)
    public List<ComponentFunctionDto> getFunctions(Component component) {
        return componentFunctionRepository
                .findAllByComponent_IdOrderByCreatedAtAscIdAsc(component.getId())
                .stream()
                .map(ComponentFunctionDto::from)
                .toList();
    }

    @Transactional
    public ComponentFunctionDto createFunction(Component component, ComponentFunctionRequestDto request) {
        ComponentFunction function = new ComponentFunction();
        function.setComponent(component);
        function.setTitle(request.title().trim());
        function.setDescription(request.description());
        function.setParentFunction(resolveParentFunction(component, request.parentFunctionId(), null));

        ComponentFunction saved = componentFunctionRepository.saveAndFlush(function);
        touch(component);
        return ComponentFunctionDto.from(saved);
    }

    @Transactional
    public ComponentFunctionDto updateFunction(
            Component component,
            long functionId,
            ComponentFunctionRequestDto request
    ) {
        ComponentFunction function = requireFunction(component, functionId);
        function.setTitle(request.title().trim());
        function.setDescription(request.description());
        function.setParentFunction(resolveParentFunction(component, request.parentFunctionId(), function));

        ComponentFunction saved = componentFunctionRepository.saveAndFlush(function);
        touch(component);
        return ComponentFunctionDto.from(saved);
    }

    /** Deletes the function; the database (V2) also deletes its child functions. */
    @Transactional
    public void deleteFunction(Component component, long functionId) {
        requireFunction(component, functionId);
        touch(component);
        componentFunctionRepository.deleteByIdBulk(functionId);
    }

    // ---------- Links ----------

    /** Links in both directions, oldest first. */
    @Transactional(readOnly = true)
    public List<ComponentLinkDto> getLinks(Component component) {
        return componentLinkRepository.findAllInvolving(component.getId()).stream()
                .map(link -> ComponentLinkDto.from(link, component.getId()))
                .toList();
    }

    /** Creates an OUTGOING link from {@code component} to another component of the same experience. */
    @Transactional
    public ComponentLinkDto createLink(
            Experience experience,
            Component component,
            ComponentLinkRequestDto request
    ) {
        Component target = componentRepository
                .findByIdAndExperience_Id(request.toComponentId(), experience.getId())
                .orElseThrow(() -> new FieldValidationException(
                        "toComponentId", "Linked component not found"));

        if (target.getId() == component.getId())
            throw new FieldValidationException("toComponentId", "A component can't link to itself");

        if (componentLinkRepository.existsByFromComponent_IdAndToComponent_IdAndRelationshipType(
                component.getId(), target.getId(), request.relationshipType()))
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "These components are already linked this way");

        ComponentLink link = new ComponentLink();
        link.setFromComponent(component);
        link.setToComponent(target);
        link.setRelationshipType(request.relationshipType());

        ComponentLink saved = componentLinkRepository.save(link);
        touch(component);
        return ComponentLinkDto.from(saved, component.getId());
    }

    /** Deletes a link from either of its ends; a link this component isn't part of is a 404. */
    @Transactional
    public void deleteLink(Component component, long linkId) {
        ComponentLink link = componentLinkRepository.findById(linkId)
                .filter(l -> l.getFromComponent().getId() == component.getId()
                        || l.getToComponent().getId() == component.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Link not found"));

        componentLinkRepository.delete(link);
        touch(component);
    }

    // ---------- Helpers ----------

    private static final int TITLE_MAX = 255;
    private static final String COPY_SUFFIX = " (Copy)";

    /**
     * The core of every Roblox place. Studio won't duplicate these (services
     * are singletons), so neither do we. The client hides Duplicate for the
     * same list (client/src/utils/componentTree.ts).
     */
    private static final Set<String> NON_DUPLICABLE_TYPES = Set.of(
            "Workspace", "Players", "Lighting", "MaterialService", "ServerScriptService",
            "ReplicatedFirst", "ReplicatedStorage", "ServerStorage", "StarterGui", "StarterPack",
            "StarterPlayer", "Teams", "SoundService", "TextChatService",
            "StarterPlayerScripts", "StarterCharacterScripts", "Terrain");

    private static String copyTitle(String title) {
        return title.length() + COPY_SUFFIX.length() <= TITLE_MAX
                ? title + COPY_SUFFIX
                : title.substring(0, TITLE_MAX - COPY_SUFFIX.length()) + COPY_SUFFIX;
    }

    /** Copies {@code source} onto its component's copy, copying its parent function first. */
    private ComponentFunction copyFunction(
            ComponentFunction source,
            Map<Long, ComponentFunction> sourceFunctions,
            Map<Long, Component> componentCopyOf,
            Map<Long, ComponentFunction> functionCopyOf
    ) {
        ComponentFunction existing = functionCopyOf.get(source.getId());
        if (existing != null)
            return existing;

        ComponentFunction parent = source.getParentFunction();
        ComponentFunction parentCopy = parent != null && sourceFunctions.containsKey(parent.getId())
                ? copyFunction(sourceFunctions.get(parent.getId()), sourceFunctions, componentCopyOf, functionCopyOf)
                : null;

        ComponentFunction copy = new ComponentFunction();
        copy.setComponent(componentCopyOf.get(source.getComponent().getId()));
        copy.setTitle(source.getTitle());
        copy.setDescription(source.getDescription());
        copy.setParentFunction(parentCopy);

        ComponentFunction saved = componentFunctionRepository.save(copy);
        functionCopyOf.put(source.getId(), saved);
        return saved;
    }

    private void applyRequest(Experience experience, Component component, ComponentRequestDto request) {
        if (!component.isDeletable()) {
            // Core Roblox components (services, Camera, Terrain, ...) keep their type and place.
            if (!request.type().trim().equals(component.getType()))
                throw new FieldValidationException("type", "Core Roblox components can't change type");
            if (!Objects.equals(request.parentId(), parentIdOf(component)))
                throw new FieldValidationException("parentId", "Core Roblox components can't be moved");
        }

        component.setTitle(request.title().trim());
        component.setDescription(request.description());
        component.setType(request.type().trim());
        component.setParent(resolveParent(experience, request.parentId(), component));
        if (request.tagIds() != null)
            replaceTags(component, resolveTags(experience, request.tagIds()));
    }

    /**
     * The parent component for {@code parentId}: it must be in the same
     * experience and, when moving an existing component, must not be the
     * component itself or one of its descendants.
     */
    private Component resolveParent(Experience experience, Long parentId, Component self) {
        if (parentId == null)
            return null;

        Component parent = componentRepository
                .findByIdAndExperience_Id(parentId, experience.getId())
                .orElseThrow(() -> new FieldValidationException("parentId", "Parent component not found"));

        // A new component has no id yet, so it can't be anyone's ancestor.
        if (self != null && self.getId() != 0)
            for (Component ancestor : ancestorsAndSelf(parent))
                if (ancestor.getId() == self.getId())
                    throw new FieldValidationException(
                            "parentId", "A component can't be moved inside itself or one of its children");

        return parent;
    }

    private ComponentFunction resolveParentFunction(
            Component component,
            Long parentFunctionId,
            ComponentFunction self
    ) {
        if (parentFunctionId == null)
            return null;

        ComponentFunction parent = componentFunctionRepository
                .findByIdAndComponent_Id(parentFunctionId, component.getId())
                .orElseThrow(() -> new FieldValidationException(
                        "parentFunctionId", "Parent function not found on this component"));

        if (self != null) {
            Set<Long> seen = new HashSet<>();
            for (ComponentFunction f = parent; f != null && seen.add(f.getId()); f = f.getParentFunction())
                if (f.getId() == self.getId())
                    throw new FieldValidationException(
                            "parentFunctionId", "A function can't be moved inside itself or one of its children");
        }

        return parent;
    }

    private ComponentFunction requireFunction(Component component, long functionId) {
        return componentFunctionRepository
                .findByIdAndComponent_Id(functionId, component.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Function not found"));
    }

    /** Tags for these ids; every id must be a tag of this experience. */
    private Set<Tag> resolveTags(Experience experience, List<Long> tagIds) {
        Set<Long> ids = tagIds.stream().filter(Objects::nonNull).collect(Collectors.toSet());
        if (ids.isEmpty())
            return new HashSet<>();

        List<Tag> tags = tagRepository.findAllByIdInAndExperience_Id(ids, experience.getId());
        if (tags.size() != ids.size())
            throw new FieldValidationException("tagIds", "One or more tags don't belong to this experience");

        return new HashSet<>(tags);
    }

    private static void replaceTags(Component component, Set<Tag> tags) {
        component.getTags().clear();
        component.getTags().addAll(tags);
    }

    /**
     * Saves the component with a fresh Last Updated. Changes to its tags,
     * functions or links don't touch its own columns, so without this
     * {@code @UpdateTimestamp} would never fire for them.
     */
    private Component touch(Component component) {
        component.setUpdatedAt(LocalDateTime.now());
        return componentRepository.saveAndFlush(component);
    }

    /** {@code start} followed by each of its ancestors; stops early if the data ever contains a cycle. */
    private static List<Component> ancestorsAndSelf(Component start) {
        List<Component> chain = new ArrayList<>();
        Set<Long> seen = new HashSet<>();
        for (Component c = start; c != null && seen.add(c.getId()); c = c.getParent())
            chain.add(c);
        return chain;
    }

    private static Predicate<Component> buildFilter(List<String> types, Long tagId, String search) {
        Set<String> typeSet = types == null ? Set.of() : types.stream()
                .filter(Objects::nonNull)
                .map(t -> t.trim().toLowerCase(Locale.ROOT))
                .filter(t -> !t.isEmpty())
                .collect(Collectors.toSet());
        String query = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);

        return component ->
                (typeSet.isEmpty() || (component.getType() != null
                        && typeSet.contains(component.getType().toLowerCase(Locale.ROOT))))
                && (tagId == null || component.getTags().stream().anyMatch(t -> t.getId() == tagId))
                && (query.isEmpty() || matches(component, query));
    }

    private static boolean matches(Component component, String query) {
        return component.getTitle().toLowerCase(Locale.ROOT).contains(query)
                || (component.getDescription() != null
                    && component.getDescription().toLowerCase(Locale.ROOT).contains(query));
    }

    private static Comparator<Component> comparatorFor(String sort) {
        if ("title".equalsIgnoreCase(sort))
            return Comparator.comparing(Component::getTitle, String.CASE_INSENSITIVE_ORDER);

        if ("created".equalsIgnoreCase(sort))
            return Comparator.comparing(Component::getCreatedAt).reversed();

        return Comparator.comparing(ComponentService::lastUpdated).reversed();
    }

    private static ComponentSummaryDto toSummary(Component component, int childCount, boolean matches) {
        return new ComponentSummaryDto(
                component.getId(),
                component.getTitle(),
                component.getType(),
                component.getStatus(),
                parentIdOf(component),
                sortedTags(component),
                childCount,
                lastUpdated(component),
                matches,
                component.isDeletable()
        );
    }

    private static List<TagDto> sortedTags(Component component) {
        return component.getTags().stream()
                .sorted(Comparator.comparing(Tag::getTitle, String.CASE_INSENSITIVE_ORDER))
                .map(TagDto::from)
                .toList();
    }

    private static Long parentIdOf(Component component) {
        return component.getParent() != null ? component.getParent().getId() : null;
    }

    private static LocalDateTime lastUpdated(Component component) {
        return component.getUpdatedAt() != null ? component.getUpdatedAt() : component.getCreatedAt();
    }
}
