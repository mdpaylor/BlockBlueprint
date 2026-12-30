import type { ComponentTag } from "../../types/componentTypes";

type ComponentTagsProps = {
  tags: ComponentTag[];
  /** Show at most this many, then "+N". Omit to show all. */
  max?: number;
};

/** Tag pills tinted with each tag's own colour. */
function ComponentTags({ tags, max }: ComponentTagsProps) {
  if (tags.length === 0) return <span className="comp-muted" aria-label="No tags">—</span>;

  const shown = max === undefined ? tags : tags.slice(0, max);
  const hidden = tags.length - shown.length;

  return (
    <span className="comp-tags">
      {shown.map((tag) => (
        <span
          key={tag.id}
          className="comp-tag"
          style={{ color: tag.color, borderColor: `${tag.color}b3`, background: `${tag.color}1f` }}
        >
          {tag.title}
        </span>
      ))}
      {hidden > 0 && (
        <span className="comp-tag comp-tag-more" title={tags.slice(shown.length).map((t) => t.title).join(", ")}>
          +{hidden}
        </span>
      )}
    </span>
  );
}

export default ComponentTags;
