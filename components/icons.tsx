// The site's one chevron and one close mark (alan, 2026-12-22, UI audit F7): 10px, 1.5 stroke, in the text's colour.
// Decorative by design: the control around it carries the name, and aria-expanded carries the state.
const CHEVRON = { down: "M2 3.5 5 6.5 8 3.5", up: "M2 6.5 5 3.5 8 6.5", right: "M3.5 2 6.5 5 3.5 8", left: "M6.5 2 3.5 5 6.5 8" };

type SvgProps = Omit<React.SVGProps<SVGSVGElement>, "d">;
const Glyph = ({ d, className, ...rest }: SvgProps & { d: string }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true" className={`glyph ${className ?? ""}`.trim()} {...rest}><path d={d} /></svg>
);

export const Chevron = ({ dir = "down", ...rest }: SvgProps & { dir?: keyof typeof CHEVRON }) => <Glyph d={CHEVRON[dir]} {...rest} />;
export const CloseMark = (props: SvgProps) => <Glyph d="M2 2 8 8M8 2 2 8" {...props} />;
