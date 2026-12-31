package com.bloxblueprint.bloxblueprint.entities;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.Date;
import java.util.HashSet;
import java.util.Set;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Entity
@Table(name = "components")
public class Component {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private long id;

    @Column(name = "title")
    private String title;

    @Column(name = "description")
    private String description;

    // Roblox class name, e.g. "Script", "ModuleScript", "Folder".
    @Column(name = "c_type")
    private String type;

    @Enumerated(EnumType.STRING)
    @Column(name = "status")
    private ComponentStatus status;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false, nullable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // Starter Roblox services are created with false; everything else is deletable.
    @Builder.Default
    @Column(name = "is_deletable", nullable = false)
    private boolean isDeletable = true;

    @ManyToOne
    @JoinColumn(name = "experience_id", nullable = false)
    private Experience experience;

    @ManyToOne
    @JoinColumn(name = "parent_component_id")
    private Component parent;

    @ManyToMany
    @JoinTable (
            name = "component_tags",
            joinColumns = @JoinColumn(name = "component_id"),
            inverseJoinColumns = @JoinColumn(name = "tag_id")
    )
    private Set<Tag> tags = new HashSet<>();

    @OneToMany(mappedBy = "fromComponent")
    private  Set<ComponentLink> outgoingLinks = new HashSet<>();

    @OneToMany(mappedBy = "toComponent")
    private Set<ComponentLink> incomingLinks =  new HashSet<>();

    @OneToMany(mappedBy = "component")
    private Set<ComponentFunction> functions = new HashSet<>();

    @OneToOne(mappedBy = "component", cascade = CascadeType.ALL)
    private Note note;

    public enum ComponentStatus {
        ACTIVE, DEPRECATED, PLANNED
    }
}
