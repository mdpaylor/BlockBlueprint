import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type {
  ComponentDetail,
  ComponentRequest,
  ComponentStatus,
  ComponentSummary,
} from "../../types/componentTypes";
import type { ValidationErrorResponse } from "../../types/experienceTypes";
import { createComponent, getComponent, updateComponent } from "../../services/componentApi";
import { COMPONENT_STATUSES, COMPONENT_STATUS_DISPLAY } from "../../utils/componentStatus";
import { descendantIds, treeComparator, type ComponentIndex } from "../../utils/componentTree";
import { KNOWN_COMPONENT_TYPES } from "../../utils/resolveComponentIcon";

type ComponentFormModalProps = {
  experienceId: number;
  index: ComponentIndex;
  /** null creates a new component; otherwise edits this one. */
  component: ComponentDetail | ComponentSummary | null;
  /** Parent preselected for a new component (null = top level). */
  defaultParentId: number | null;
  onClose: () => void;
  onSaved: (saved: ComponentDetail, isNew: boolean) => void;
};

type FieldErrors = Partial<Record<keyof ComponentRequest, string>>;

// Same rule as the backend's @Pattern on ComponentRequestDto.type.
const ROBLOX_CLASS_NAME = /^[A-Z][A-Za-z0-9]*$/;

async function readValidationErrors(response: Response): Promise<FieldErrors | null> {
  try {
    const data = (await response.json()) as ValidationErrorResponse;
    return data?.errors ?? null;
  } catch {
    return null;
  }
}

/** Parent options in tree order, indented by depth, without `excluded` ids. */
function parentOptions(index: ComponentIndex, excluded: Set<number>) {
  const options: { id: number; label: string }[] = [];
  const visit = (parentId: number | null, depth: number) => {
    for (const child of [...(index.childrenOf.get(parentId) ?? [])].sort(treeComparator)) {
      if (excluded.has(child.id)) continue;
      options.push({ id: child.id, label: `${"\u00a0\u00a0\u00a0".repeat(depth)}${child.title}` });
      visit(child.id, depth + 1);
    }
  };
  visit(null, 0);
  return options;
}

// Rendered only while open; the parent mounts it to open and unmounts it to close.
function ComponentFormModal({
  experienceId,
  index,
  component,
  defaultParentId,
  onClose,
  onSaved,
}: ComponentFormModalProps) {
  const isNew = component === null;
  // Core Roblox components keep their type and place (the server enforces this too).
  const isCore = component !== null && !component.deletable;
  const dialogRef = useRef<HTMLDialogElement>(null);

  // The list rows have no description; when editing from one, load it.
  const hasDescription = component === null || "description" in component;
  const [description, setDescription] = useState(
    component && "description" in component ? (component.description ?? "") : "",
  );
  const [descriptionLoaded, setDescriptionLoaded] = useState(hasDescription);

  const [title, setTitle] = useState(component?.title ?? "");
  const [type, setType] = useState(component?.type ?? "");
  const [status, setStatus] = useState<ComponentStatus>(component?.status ?? "ACTIVE");
  const [parentId, setParentId] = useState<string>(
    String((component ? component.parentId : defaultParentId) ?? ""),
  );

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    if (hasDescription || !component) return;
    let ignore = false;

    getComponent(experienceId, component.id)
      .then(async (response) => {
        if (ignore) return;
        if (response.ok) {
          const loaded = (await response.json()) as ComponentDetail;
          if (!ignore) setDescription(loaded.description ?? "");
        }
      })
      .catch((e) => console.error("Error loading component", e))
      .finally(() => {
        if (!ignore) setDescriptionLoaded(true);
      });

    return () => {
      ignore = true;
    };
  }, [experienceId, component, hasDescription]);

  // A component can't be moved inside itself or one of its children.
  const excluded = component ? descendantIds(index, component.id) : new Set<number>();
  const options = parentOptions(index, excluded);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const clientErrors: FieldErrors = {};
    if (!title.trim()) clientErrors.title = "Title is required";
    if (!type.trim()) clientErrors.type = "Type is required";
    else if (!ROBLOX_CLASS_NAME.test(type.trim()))
      clientErrors.type = "Type must be a Roblox class name, e.g. Script or ModuleScript";

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setGeneralError(null);
      return;
    }

    // tagIds is left out on purpose: edits keep the component's current tags.
    const body: ComponentRequest = {
      title: title.trim(),
      description: description.trim() || null,
      type: type.trim(),
      status,
      parentId: parentId ? Number(parentId) : null,
    };

    setIsSaving(true);
    setFieldErrors({});
    setGeneralError(null);

    try {
      const response = isNew
        ? await createComponent(experienceId, body)
        : await updateComponent(experienceId, component.id, body);

      if (response.ok) {
        onSaved((await response.json()) as ComponentDetail, isNew);
        return;
      }

      const errors = response.status === 400 ? await readValidationErrors(response) : null;
      if (errors && Object.keys(errors).length > 0) {
        setFieldErrors(errors);
      } else if (response.status === 404) {
        setGeneralError("This component no longer exists.");
      } else {
        setGeneralError("Couldn't save the component. Please try again.");
      }
    } catch (e) {
      console.error("Error saving component", e);
      setGeneralError("Couldn't reach the server. Please try again.");
    }

    setIsSaving(false);
  }

  function requestClose() {
    if (!isSaving) onClose();
  }

  function fieldProps(field: keyof ComponentRequest) {
    const error = fieldErrors[field];
    return {
      className: error ? "invalid" : undefined,
      "aria-invalid": Boolean(error),
      "aria-describedby": error ? `comp-${field}-error` : undefined,
    };
  }

  function fieldError(field: keyof ComponentRequest) {
    const error = fieldErrors[field];
    return error ? (
      <span id={`comp-${field}-error`} className="exp-field-error">
        {error}
      </span>
    ) : null;
  }

  return (
    <dialog
      ref={dialogRef}
      className="exp-dialog"
      aria-labelledby="comp-form-title"
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
    >
      <form className="exp-dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="exp-dialog-header">
          <h2 id="comp-form-title">{isNew ? "New Component" : "Edit Component"}</h2>
          <button type="button" className="exp-dialog-close" aria-label="Close" onClick={requestClose}>
            <X size={18} />
          </button>
        </div>

        {generalError && (
          <div className="exp-dialog-error" role="alert">
            {generalError}
          </div>
        )}

        <div className="exp-field">
          <label htmlFor="comp-title">Title</label>
          <input
            id="comp-title"
            value={title}
            maxLength={255}
            autoFocus
            placeholder="e.g. Customer Manager"
            onChange={(event) => setTitle(event.target.value)}
            {...fieldProps("title")}
          />
          {fieldError("title")}
        </div>

        <div className="comp-field-row">
          <div className="exp-field">
            <label htmlFor="comp-type">Type</label>
            <input
              id="comp-type"
              list="comp-type-options"
              value={type}
              maxLength={64}
              placeholder="e.g. Script"
              autoComplete="off"
              spellCheck={false}
              disabled={isCore}
              onChange={(event) => setType(event.target.value)}
              {...fieldProps("type")}
            />
            <datalist id="comp-type-options">
              {KNOWN_COMPONENT_TYPES.map((known) => (
                <option key={known} value={known} />
              ))}
            </datalist>
            {fieldError("type")}
          </div>

          <div className="exp-field">
            <label htmlFor="comp-status">Status</label>
            <select
              id="comp-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ComponentStatus)}
              {...fieldProps("status")}
            >
              {COMPONENT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {COMPONENT_STATUS_DISPLAY[value].label}
                </option>
              ))}
            </select>
            {fieldError("status")}
          </div>
        </div>

        <div className="exp-field">
          <label htmlFor="comp-parent">Inside</label>
          <select
            id="comp-parent"
            value={parentId}
            disabled={isCore}
            onChange={(event) => setParentId(event.target.value)}
            {...fieldProps("parentId")}
          >
            <option value="">Top level</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          {fieldError("parentId")}
          {isCore && (
            <span className="comp-field-hint">Core Roblox components can't change type or move.</span>
          )}
        </div>

        <div className="exp-field">
          <label htmlFor="comp-description">Description</label>
          <textarea
            id="comp-description"
            rows={4}
            value={description}
            maxLength={10000}
            disabled={!descriptionLoaded}
            placeholder={descriptionLoaded ? "What does this component do?" : "Loading…"}
            onChange={(event) => setDescription(event.target.value)}
            {...fieldProps("description")}
          />
          {fieldError("description")}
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
          <button
            type="submit"
            className="exp-btn exp-btn-primary"
            disabled={isSaving || !descriptionLoaded}
          >
            {isSaving ? "Saving…" : isNew ? "Create Component" : "Save Changes"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export default ComponentFormModal;
