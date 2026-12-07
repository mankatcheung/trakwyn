/** A dark, scrollable block for a command or config the visitor copies. */
export function CodeBlock({ children }: { children: string }) {
  return (
    <pre
      tabIndex={0}
      className="overflow-x-auto rounded-xl bg-stone-900 p-4 text-[12.5px] leading-relaxed wrap-anywhere whitespace-pre-wrap text-stone-100"
    >
      {children}
    </pre>
  );
}
