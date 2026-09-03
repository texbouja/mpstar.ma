export enum ContentType {
  Section = 'SECTION',
  Lesson = 'LESSON',
  Exercise = 'EXERCISE',
  /**
   * A devoir libre. It is stored as an `exercise` with `kind = 'homework'`;
   * this value exists so the creation screen can offer it as its own thing,
   * which is the whole point — creating one must not pass through the
   * question editor.
   */
  Homework = 'HOMEWORK'
}
