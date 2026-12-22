/**
 * toss-flat section divider: one 10 px #F2F4F6 band that runs edge to edge of the
 * screen (the page container carries px-4 / sm:px-6, so the band pulls out by the
 * same gutter). It replaces the old grey canvas + nested white cards: sections are
 * separated by this strip alone, with no border, shadow or radius.
 */
export function SectionDivider({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`-mx-4 h-[10px] shrink-0 bg-[#F2F4F6] sm:-mx-6 ${className}`} />;
}
