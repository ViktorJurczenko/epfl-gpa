// Puts values into a text with {name} placeholders. Used by t() for the
// translated texts.

/**
 * Replaces each `{name}` in the template with the value of that name, shown
 * exactly as given. A placeholder without a value stays as it is.
 */
export function fillPlaceholders(
  template: string,
  values: Record<string, string | number>,
): string {
  // One pass over the template, so that a value containing "{count}" is not
  // filled in turn. The replacement is a function because in a text, "$&" and
  // "$$" would have a special meaning.
  return template.replaceAll(/\{(\w+)\}/g, (placeholder: string, name: string) => {
    return Object.hasOwn(values, name) ? String(values[name]) : placeholder;
  });
}
