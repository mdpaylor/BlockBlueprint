import { useEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { deleteComponent } from "../../services/componentApi";

type DeleteComponentDialogProps = {
  experienceId: number;
  component: { id: number; title: string };
  /** How many components are inside it (they are deleted too). */
  descendantCount: number;
  onClose: () => void;
  onDeleted: (componentId: number) => void;
};

// Rendered only while open; the parent mounts it to open and unmounts it to close.
function DeleteComponentDialog({
  experienceId,
  component,
  descendantCount,
  onClose,
  onDeleted,
}: DeleteComponentDialogProps) {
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
      const response = await deleteComponent(experienceId, component.id);
      // 404 means it's already gone, which is the outcome the user wanted.
      if (response.ok || response.status === 404) {
        onDeleted(component.id);
        return;
      }
      setError(
        response.status === 409
          ? "This is a core part of the project and can't be deleted."
          : "Couldn't delete the component. Please try again.",
      );
    } catch (e) {
      console.error("Error deleting component", e);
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
      aria-labelledby="comp-delete-title"
      aria-describedby="comp-delete-text"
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
          <h2 id="comp-delete-title">Delete component</h2>
        </div>

        <p id="comp-delete-text" className="exp-dialog-text">
          Delete <strong>{component.title}</strong>?{" "}
          {descendantCount > 0 && (
            <>
              This also deletes the{" "}
              <strong>
                {descendantCount} {descendantCount === 1 ? "component" : "components"}
              </strong>{" "}
              inside it.{" "}
            </>
          )}
          Its functions and links are removed too.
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

export default DeleteComponentDialog;
