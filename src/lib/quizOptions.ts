/** The answers of a quiz scene; none when the writer has not filled them in. */
export function quizOptions(options?: string[]): readonly string[] {
  return Array.isArray(options) ? options : [];
}
