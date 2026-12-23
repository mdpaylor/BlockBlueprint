import { useEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import type { Experience } from "../../types/experienceTypes";
import { deleteExperience } from "../../services/experienceApi";

type DeleteExperienceDialogProps = {
  experience: Experience;
  onClose: () => void;
  onDeleted: (experienceId: number) => void;
};

// Rendered only while open; the parent mounts it to open and unmounts it to close.
function DeleteExperienceDialog({ experience, onClose, onDeleted }: DeleteExperienceDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function handleDelete() {
    if (isDeleting) return;
    setIsDeleting(true);
    setError(null);

    try {
      const response = await deleteExperience(experience.id);
      // 404 means it's already gone, which is the outcome the user wanted.
      if (response.ok || response.status === 404) {
        onDeleted(experience.id);
        return;
      }
      setError("Couldn't delete the experience. Please try again.");
    } catch (e) {
      console.error("Error deleting experience", e);
      setError("Couldn't reach the server. Please try again.");
    }

    setIsDeleting(false);
  }

  function requestClose() {
    if (!isDeleting) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="exp-dialog exp-dialog--confirm"
      aria-labelledby="exp-delete-title"
      aria-describedby="exp-delete-text"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
    >
      <div className="exp-dialog-form">
        <div className="exp-dialog-confirm-heading">
          <span className="exp-dialog-confirm-icon" aria-hidden="true">
            <TriangleAlert size={20} />
          </span>
          <h2 id="exp-delete-title">Delete experience</h2>
        </div>

        <p id="exp-delete-text" className="exp-dialog-text">
          Delete <strong>{experience.title}</strong>? This permanently deletes its
          components, tasks, updates, notes, tags and monetization items.
        </p>

        {error && (
          <div className="exp-dialog-error" role="alert">
            {error}
          </div>
        )}

        <div className="exp-dialog-actions">
          <button
            type="button"
            className="exp-btn exp-btn-secondary"
            onClick={requestClose}
            disabled={isDeleting}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className="exp-btn exp-btn-danger"
            onClick={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

export default DeleteExperienceDialog;
