import { cn } from "@/lib/cn";

/**
 * Big uppercase headline with one word in the accent serif and a red full stop:
 * PRINT <em>your</em> STORY. Screen readers read it as a normal sentence.
 */
export function Headline({
  as: Tag = "h1",
  text,
  id,
  className,
  stopClassName = "text-red",
}: {
  as?: "h1" | "h2";
  text: { before: string; accent: string; after: string };
  id?: string;
  className?: string;
  stopClassName?: string;
}) {
  return (
    <Tag id={id} className={cn("uppercase", className)}>
      {text.before} <em>{text.accent}</em> {text.after}
      <span className={stopClassName}>.</span>
    </Tag>
  );
}
