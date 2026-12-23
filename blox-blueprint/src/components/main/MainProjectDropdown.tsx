import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useMatch, useNavigate } from "react-router-dom";
import { useExperience } from "../../context/ExperienceContext";
import type { ExperienceBrief } from "../../types/experienceTypes";

function MainProjectDropdown() {
  const {
    activeExperience,
    experiences,
    experiencesStatus,
    setActiveExperience,
    reloadExperiences,
  } = useExperience();
  const [isOpen, setIsOpen] = useState(false);

  const loadFailed = experiencesStatus === "error";
  let buttonLabel = activeExperience?.title ?? "No projects";
  if (!activeExperience && loadFailed) buttonLabel = "Couldn't load projects – retry";
  else if (!activeExperience && experiencesStatus === "loading") buttonLabel = "Loading projects…";

  const dropdownRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const experienceMatch = useMatch("/experiences/:experienceId/*");

  function selectExperience(experience: ExperienceBrief) {
    setActiveExperience(experience);
    setIsOpen(false);

    // On an experience-scoped page, stay on the same sub-page for the newly
    // selected experience (/experiences/5/tasks -> /experiences/7/tasks).
    // Pages that aren't scoped to one experience stay where they are.
    if (experienceMatch) {
      const rest = experienceMatch.params["*"];
      navigate(`/experiences/${experience.id}${rest ? `/${rest}` : ""}`);
    }
  }

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(event: PointerEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerup", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerup", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  return (
    <div className="main-project-dropdown" ref={dropdownRef}>
      <button
        className="main-project-dropdown-button"
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        title={loadFailed ? "Click to retry" : undefined}
        onClick={() => {
          if (loadFailed) {
            reloadExperiences();
            return;
          }
          setIsOpen((current) => !current && activeExperience !== null);
        }}
      >
        <span>{buttonLabel}</span>
        {(experiences?.length ?? 0) > 0 && (
          <ChevronDown
            className={isOpen ? "dropdown-chevron open" : "dropdown-chevron"}
            size={16}
          />
        )}
      </button>

      {isOpen && (
        <div className="main-project-menu" role="listbox">
          {experiences?.map((experience) => (
            <button
              key={experience.id}
              className={
                experience.id === activeExperience?.id
                  ? "main-project-option selected"
                  : "main-project-option"
              }
              type="button"
              role="option"
              aria-selected={experience.id === activeExperience?.id}
              onClick={() => selectExperience(experience)}
            >
              {experience.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default MainProjectDropdown;
