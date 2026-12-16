import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, Ref } from "react";

type IconButtonProps = {
  label: string;
  icon: LucideIcon;
  ref?: Ref<HTMLButtonElement>;
  /** Shows the label as a CSS tooltip on hover and keyboard focus instead of a native title. */
  tip?: boolean;
} & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "aria-label" | "title"
>;

export function IconButton({
  label,
  icon: Icon,
  tip,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={tip ? undefined : label}
      data-tip={tip ? label : undefined}
      {...rest}
    >
      <Icon aria-hidden="true" size={16} />
    </button>
  );
}
