import type { ReactNode } from "react";

type FoldProps = { title: string; children: ReactNode; onToggle?: (open: boolean) => void };

export default function Fold({ title, children, onToggle }: FoldProps) {
  return (
    <details onToggle={(event) => onToggle?.(event.currentTarget.open)}>
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}
