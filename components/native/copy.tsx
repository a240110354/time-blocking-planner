import type { ReactNode } from "react";

/**
 * Renders the approved copy's inline markdown — links, strong text and code —
 * as elements, so a section body stays exactly as approved while its links
 * stay real links.
 */
export function Inline({ text }: { text: string }): ReactNode {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      return (
        <a key={i} href={link[2]}>
          {link[1]}
        </a>
      );
    }
    const strong = /^\*\*([^*]+)\*\*$/.exec(part);
    if (strong) return <strong key={i}>{strong[1]}</strong>;
    const code = /^`([^`]+)`$/.exec(part);
    if (code) return <code key={i}>{code[1]}</code>;
    return part;
  });
}

/** A body paragraph set for reading, with its inline links rendered. */
export function Prose({ text, className }: { text: string; className?: string }): ReactNode {
  return (
    <p className={className ? `prose ${className}` : "prose"}>
      <Inline text={text} />
    </p>
  );
}
