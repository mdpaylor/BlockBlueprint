package com.bloxblueprint.bloxblueprint.controllers.components;

import com.bloxblueprint.bloxblueprint.dtos.component.*;
import com.bloxblueprint.bloxblueprint.entities.Component;
import com.bloxblueprint.bloxblueprint.entities.Experience;
import com.bloxblueprint.bloxblueprint.services.component.ComponentService;
import com.bloxblueprint.bloxblueprint.services.experience.ExperienceAccessService;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.List;

/**
 * Components of one experience. Functions and links are only ever managed
 * from their component, so they are nested routes here rather than their own
 * controllers. Every route first checks that the caller owns the experience;
 * missing or foreign ids are 404s.
 */
@AllArgsConstructor
@RestController
@RequestMapping("/api/experiences/{experienceId}/components")
public class ComponentController {
    private ComponentService componentService;
    private ExperienceAccessService experienceAccessService;

    // ---------- Components ----------

    /**
     * Flat list; build the tree from parentId. With filters, ancestors of the
     * matches are included with matches=false.
     *
     * @param type repeatable Roblox class name, e.g. ?type=Script&type=LocalScript
     * @param tag  tag id
     * @param sort "updated" (default), "title" or "created"
     */
    @GetMapping
    public ResponseEntity<List<ComponentSummaryDto>> getComponents(
            Authentication authentication,
            @PathVariable long experienceId,
            @RequestParam(required = false) List<String> type,
            @RequestParam(required = false) Long tag,
            @RequestParam(required = false) String search,
            @RequestParam(required = false, defaultValue = "updated") String sort
    ) {
        Experience experience = requireExperience(authentication, experienceId);

        return ResponseEntity.ok(componentService.getComponents(experience, type, tag, search, sort));
    }

    @PostMapping
    public ResponseEntity<ComponentDetailDto> createComponent(
            Authentication authentication,
            @PathVariable long experienceId,
            @Valid @RequestBody ComponentRequestDto request,
            UriComponentsBuilder uriBuilder
    ) {
        Experience experience = requireExperience(authentication, experienceId);
        ComponentDetailDto created = componentService.createComponent(experience, request);

        var location = uriBuilder
                .path("/api/experiences/{experienceId}/components/{id}")
                .buildAndExpand(experienceId, created.id())
                .toUri();

        return ResponseEntity.created(location).body(created);
    }

    @GetMapping("/{componentId}")
    public ResponseEntity<ComponentDetailDto> getComponent(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);

        return ResponseEntity.ok(componentService.getComponent(component));
    }

    @PutMapping("/{componentId}")
    public ResponseEntity<ComponentDetailDto> updateComponent(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            @Valid @RequestBody ComponentRequestDto request
    ) {
        Experience experience = requireExperience(authentication, experienceId);
        Component component = componentService.requireComponent(experience, componentId);

        return ResponseEntity.ok(componentService.updateComponent(experience, component, request));
    }

    /**
     * Child components, functions, links and tag rows are deleted with it (V2 cascades).
     * 409 for starter components that can't be deleted (Roblox services, Camera, Terrain, ...).
     */
    @DeleteMapping("/{componentId}")
    public ResponseEntity<Void> deleteComponent(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);

        if (componentService.deleteComponent(component))
            return ResponseEntity.noContent().build();

        return ResponseEntity.status(HttpStatus.CONFLICT).build();
    }

    @PutMapping("/{componentId}/tags")
    public ResponseEntity<ComponentDetailDto> setTags(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            @Valid @RequestBody ComponentTagsRequestDto request
    ) {
        Experience experience = requireExperience(authentication, experienceId);
        Component component = componentService.requireComponent(experience, componentId);

        return ResponseEntity.ok(componentService.setTags(experience, component, request.tagIds()));
    }

    /**
     * Deep copy, like Studio's Duplicate: the component and everything inside
     * it, next to the original. 400 for Roblox services, which can't be duplicated.
     */
    @PostMapping("/{componentId}/duplicate")
    public ResponseEntity<ComponentDetailDto> duplicateComponent(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            UriComponentsBuilder uriBuilder
    ) {
        Experience experience = requireExperience(authentication, experienceId);
        Component component = componentService.requireComponent(experience, componentId);
        ComponentDetailDto created = componentService.duplicateComponent(experience, component);

        var location = uriBuilder
                .path("/api/experiences/{experienceId}/components/{id}")
                .buildAndExpand(experienceId, created.id())
                .toUri();

        return ResponseEntity.created(location).body(created);
    }

    // ---------- Functions ----------

    @GetMapping("/{componentId}/functions")
    public ResponseEntity<List<ComponentFunctionDto>> getFunctions(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);

        return ResponseEntity.ok(componentService.getFunctions(component));
    }

    @PostMapping("/{componentId}/functions")
    public ResponseEntity<ComponentFunctionDto> createFunction(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            @Valid @RequestBody ComponentFunctionRequestDto request,
            UriComponentsBuilder uriBuilder
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);
        ComponentFunctionDto created = componentService.createFunction(component, request);

        var location = uriBuilder
                .path("/api/experiences/{experienceId}/components/{componentId}/functions/{id}")
                .buildAndExpand(experienceId, componentId, created.id())
                .toUri();

        return ResponseEntity.created(location).body(created);
    }

    @PutMapping("/{componentId}/functions/{functionId}")
    public ResponseEntity<ComponentFunctionDto> updateFunction(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            @PathVariable long functionId,
            @Valid @RequestBody ComponentFunctionRequestDto request
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);

        return ResponseEntity.ok(componentService.updateFunction(component, functionId, request));
    }

    @DeleteMapping("/{componentId}/functions/{functionId}")
    public ResponseEntity<Void> deleteFunction(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            @PathVariable long functionId
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);
        componentService.deleteFunction(component, functionId);

        return ResponseEntity.noContent().build();
    }

    // ---------- Links ----------

    /** Links in both directions; each says whether it is OUTGOING or INCOMING. */
    @GetMapping("/{componentId}/links")
    public ResponseEntity<List<ComponentLinkDto>> getLinks(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);

        return ResponseEntity.ok(componentService.getLinks(component));
    }

    @PostMapping("/{componentId}/links")
    public ResponseEntity<ComponentLinkDto> createLink(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            @Valid @RequestBody ComponentLinkRequestDto request,
            UriComponentsBuilder uriBuilder
    ) {
        Experience experience = requireExperience(authentication, experienceId);
        Component component = componentService.requireComponent(experience, componentId);
        ComponentLinkDto created = componentService.createLink(experience, component, request);

        var location = uriBuilder
                .path("/api/experiences/{experienceId}/components/{componentId}/links/{id}")
                .buildAndExpand(experienceId, componentId, created.id())
                .toUri();

        return ResponseEntity.created(location).body(created);
    }

    /** Works from either end of the link. */
    @DeleteMapping("/{componentId}/links/{linkId}")
    public ResponseEntity<Void> deleteLink(
            Authentication authentication,
            @PathVariable long experienceId,
            @PathVariable long componentId,
            @PathVariable long linkId
    ) {
        Component component = requireComponent(authentication, experienceId, componentId);
        componentService.deleteLink(component, linkId);

        return ResponseEntity.noContent().build();
    }

    // ---------- Access ----------

    private Experience requireExperience(Authentication authentication, long experienceId) {
        return experienceAccessService.requireOwned(experienceId, authentication.getName());
    }

    private Component requireComponent(Authentication authentication, long experienceId, long componentId) {
        return componentService.requireComponent(requireExperience(authentication, experienceId), componentId);
    }
}
