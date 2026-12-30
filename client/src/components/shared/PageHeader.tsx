import { Plus, type LucideIcon } from "lucide-react";

type PageHeaderProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  onClickFunction: () => void;
  buttonText: string;
};

function PageHeader({
  icon: Icon,
  title,
  description,
  onClickFunction,
  buttonText,
}: PageHeaderProps) {
  return (
    <header className="exp-header">
      <div className="page-bg-grid exp-header-grid" aria-hidden="true" />
      <span className="exp-header-icon" aria-hidden="true">
        <Icon size={28} />
      </span>
      <div className="exp-header-text">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <button
        type="button"
        className="exp-new-button"
        onClick={onClickFunction}
      >
        <Plus size={18} />
        {buttonText}
      </button>
    </header>
  );
}

export default PageHeader;
