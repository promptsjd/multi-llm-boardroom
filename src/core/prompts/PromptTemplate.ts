export interface PromptTemplate {
  id: string;
  version: number;
  text: string;
}

// Replaces {variable} tokens in the template text.
// Throws if a token in the template has no matching key in vars.
// Extra keys in vars (not referenced in the template) are silently ignored.
export function interpolate(template: PromptTemplate, vars: Record<string, string>): string {
  return template.text.replace(/\{(\w+)\}/g, (_match, key: string) => {
    if (!(key in vars)) {
      throw new Error(`Template "${template.id}" references undefined variable: {${key}}`);
    }
    return vars[key];
  });
}
