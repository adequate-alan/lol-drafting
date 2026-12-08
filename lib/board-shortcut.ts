// "/" goes to the board (alan, 2026-12-08, audit M6): from anywhere in the Draft Room, a plain "/" focuses the field of
// the role being picked. It never fires while typing: not in a text field, a select or an editable region, not with a
// modifier held (so browser and system shortcuts keep their keys), and not during text composition.
type KeyLike = { key: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; isComposing?: boolean; defaultPrevented?: boolean; repeat?: boolean };
type TargetLike = { tagName?: string; isContentEditable?: boolean; getAttribute?: (name: string) => string | null } | null | undefined;

const TYPING = new Set(["INPUT", "TEXTAREA", "SELECT"]);
const TYPING_ROLES = new Set(["textbox", "searchbox", "combobox", "spinbutton"]);

export function typingIn(target: TargetLike): boolean {
  if (!target) return false;
  if (TYPING.has((target.tagName ?? "").toUpperCase()) || target.isContentEditable) return true;
  return TYPING_ROLES.has(target.getAttribute?.("role") ?? "");
}

export function wantsBoard(e: KeyLike, target: TargetLike): boolean {
  if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented || e.repeat) return false;
  return !typingIn(target);
}
