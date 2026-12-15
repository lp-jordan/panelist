// A dialogue cue is typed as one field: the character's name plus any delivery
// tags in parentheses at the end, the way comic scripts write them:
// "BONE (OFF)", "MIRA (V.O.)", "BONE (WHISPER) (CONT'D)". The tags are part of
// how the line prints, not who's speaking, so anything that's about the
// character (the cast list, autocomplete, the script report) goes by the name
// with the tags taken off.

const TRAILING_TAG = /\s*\([^()]*\)\s*$/;

/** "BONE (OFF)" → "BONE". A cue that's only a tag, like "(OFF)", is left as is. */
export function speakerName(cue: string): string {
  let name = cue.trim().replace(/\s+/g, " ");
  while (TRAILING_TAG.test(name)) {
    const stripped = name.replace(TRAILING_TAG, "");
    if (!stripped) break;
    name = stripped;
  }
  return name;
}
