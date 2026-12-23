import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type {
  Experience,
  ExperienceRequest,
  ExperienceStatus,
  ValidationErrorResponse,
} from "../../types/experienceTypes";
import { createExperience, updateExperience } from "../../services/experienceApi";
import {
  EXPERIENCE_STATUSES,
  EXPERIENCE_STATUS_DISPLAY,
} from "../../utils/experienceStatus";

type ExperienceFormModalProps = {
  // null creates a new experience; otherwise edits this one.
  experience: Experience | null;
  onClose: () => void;
  onSaved: (saved: Experience, isNew: boolean) => void;
};

type FieldErrors = Partial<Record<keyof ExperienceRequest, string>>;

// Matches the backend's @Size(max = 512) and the VARCHAR(512) column.
const IMAGE_URL_MAX = 512;

/** Only linked images are supported; pasted image data (data: URLs) is far too long to store. */
function checkImageUrl(value: string): string | null {
  if (!value) return null;
  if (value.startsWith("data:")) {
    return "Pasted image data isn't supported. Use a link to an image hosted online (https://…).";
  }
  if (!/^https?:\/\//i.test(value)) return "Image URL must start with http:// or https://";
  if (value.length > IMAGE_URL_MAX) {
    return `Image URL must be at most ${IMAGE_URL_MAX} characters (this one is ${value.length})`;
  }
  return null;
}

async function readValidationErrors(response: Response): Promise<FieldErrors | null> {
  try {
    const data = (await response.json()) as ValidationErrorResponse;
    return data?.errors ?? null;
  } catch {
    return null;
  }
}

// Rendered only while open; the parent mounts it to open and unmounts it to close.
function ExperienceFormModal({ experience, onClose, onSaved }: ExperienceFormModalProps) {
  const isNew = experience === null;
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [title, setTitle] = useState(experience?.title ?? "");
  const [description, setDescription] = useState(experience?.description ?? "");
  const [imageUrl, setImageUrl] = useState(experience?.imageUrl ?? "");
  const [status, setStatus] = useState<ExperienceStatus>(experience?.status ?? "PLANNED");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const clientErrors: FieldErrors = {};
    if (!title.trim()) clientErrors.title = "Title is required";
    const imageError = checkImageUrl(imageUrl.trim());
    if (imageError) clientErrors.imageUrl = imageError;

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setGeneralError(null);
      return;
    }

    const body: ExperienceRequest = {
      title: title.trim(),
      description: description.trim() || null,
      imageUrl: imageUrl.trim() || null,
      status,
    };

    setIsSaving(true);
    setFieldErrors({});
    setGeneralError(null);

    try {
      const response = isNew
        ? await createExperience(body)
        : await updateExperience(experience.id, body);

      if (response.ok) {
        onSaved((await response.json()) as Experience, isNew);
        return;
      }

      const errors = response.status === 400 ? await readValidationErrors(response) : null;
      if (errors && Object.keys(errors).length > 0) {
        setFieldErrors(errors);
      } else if (response.status === 404) {
        setGeneralError("This experience no longer exists.");
      } else {
        setGeneralError("Couldn't save the experience. Please try again.");
      }
    } catch (e) {
      console.error("Error saving experience", e);
      setGeneralError("Couldn't reach the server. Please try again.");
    }

    setIsSaving(false);
  }

  function requestClose() {
    if (!isSaving) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="exp-dialog"
      aria-labelledby="exp-form-title"
      onCancel={(event) => {
        // Esc: let React state decide when the dialog goes away.
        event.preventDefault();
        requestClose();
      }}
    >
      <form className="exp-dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="exp-dialog-header">
          <h2 id="exp-form-title">{isNew ? "New Experience" : "Edit Experience"}</h2>
          <button
            type="button"
            className="exp-dialog-close"
            aria-label="Close"
            onClick={requestClose}
          >
            <X size={18} />
          </button>
        </div>

        {generalError && (
          <div className="exp-dialog-error" role="alert">
            {generalError}
          </div>
        )}

        <div className="exp-field">
          <label htmlFor="exp-title">Title</label>
          <input
            id="exp-title"
            className={fieldErrors.title ? "invalid" : undefined}
            value={title}
            maxLength={255}
            autoFocus
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? "exp-title-error" : undefined}
            onChange={(event) => setTitle(event.target.value)}
          />
          {fieldErrors.title && (
            <span id="exp-title-error" className="exp-field-error">
              {fieldErrors.title}
            </span>
          )}
        </div>

        <div className="exp-field">
          <label htmlFor="exp-description">Description</label>
          <textarea
            id="exp-description"
            className={fieldErrors.description ? "invalid" : undefined}
            rows={4}
            value={description}
            maxLength={10000}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? "exp-description-error" : undefined}
            onChange={(event) => setDescription(event.target.value)}
          />
          {fieldErrors.description && (
            <span id="exp-description-error" className="exp-field-error">
              {fieldErrors.description}
            </span>
          )}
        </div>

        <div className="exp-field">
          <label htmlFor="exp-image-url">Image URL</label>
          <input
            id="exp-image-url"
            type="url"
            className={fieldErrors.imageUrl ? "invalid" : undefined}
            placeholder="https://"
            value={imageUrl}
            aria-invalid={Boolean(fieldErrors.imageUrl)}
            aria-describedby={fieldErrors.imageUrl ? "exp-image-url-error" : undefined}
            onChange={(event) => setImageUrl(event.target.value)}
          />
          {fieldErrors.imageUrl && (
            <span id="exp-image-url-error" className="exp-field-error">
              {fieldErrors.imageUrl}
            </span>
          )}
        </div>

        <div className="exp-field">
          <label htmlFor="exp-status">Status</label>
          <select
            id="exp-status"
            className={fieldErrors.status ? "invalid" : undefined}
            value={status}
            onChange={(event) => setStatus(event.target.value as ExperienceStatus)}
          >
            {EXPERIENCE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {EXPERIENCE_STATUS_DISPLAY[value].label}
              </option>
            ))}
          </select>
          {fieldErrors.status && (
            <span className="exp-field-error">{fieldErrors.status}</span>
          )}
        </div>

        <div className="exp-dialog-actions">
          <button
            type="button"
            className="exp-btn exp-btn-secondary"
            onClick={requestClose}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button type="submit" className="exp-btn exp-btn-primary" disabled={isSaving}>
            {isSaving ? "Saving…" : isNew ? "Create Experience" : "Save Changes"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default ExperienceFormModal;
