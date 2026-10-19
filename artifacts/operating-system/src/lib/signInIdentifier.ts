/**
 * Clerk owns this field and may remount it as the sign-in step changes.
 * Only relax browser identifier formatting, never password/MFA validation.
 * Clerk continues to validate identifiers and authenticate on the server.
 */
export function watchSignInIdentifier(root: HTMLElement): () => void {
  const normalize = () => {
    for (const input of root.querySelectorAll<HTMLInputElement>('input[name="identifier"]')) {
      if (input.type !== "text") input.type = "text";
      if (input.hasAttribute("pattern")) input.removeAttribute("pattern");
      if (input.autocomplete !== "username") input.autocomplete = "username";
      if (input.inputMode !== "text") input.inputMode = "text";
    }
  };
  normalize();
  const observer = new MutationObserver(normalize);
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["type", "pattern", "autocomplete", "inputmode"],
  });
  return () => observer.disconnect();
}
