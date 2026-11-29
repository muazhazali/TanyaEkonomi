import type { LocalizedText } from "@/lib/types";

export function T({
  en,
  ms,
  className,
}: {
  en: string;
  ms: string;
  className?: string;
}) {
  return (
    <>
      <span className={`i18n-en ${className ?? ""}`} lang="en">
        {en}
      </span>
      <span className={`i18n-ms ${className ?? ""}`} lang="ms">
        {ms}
      </span>
    </>
  );
}

export function LText({
  text,
  className,
}: {
  text: LocalizedText;
  className?: string;
}) {
  return <T en={text.en} ms={text.ms} className={className} />;
}
