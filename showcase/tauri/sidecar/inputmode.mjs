// Hybrid voice input mode ("Eingabe" / "Eingabe ein" -> "Eingabe aus") for active text/chat fields.

const STOP_RE = /^(?:(?:hey|hi|hallo|okay|ok|ja|bitte|yo)\s+)*(?:(?:marvin|jarvis|jervis)[\s,!.:;-]+)?(?:bitte\s+)?(?:den\s+|der\s+|das\s+)?(?:eingabe(?:modus)?\s+(?:aus|beenden|stopp|stop|ausmachen|deaktivieren)|diktat\s+(?:aus|beenden|stopp)|aus\s+dem\s+eingabemodus)[\s.!?]*$/i;
const START_RE = /^(?:(?:hey|hi|hallo|okay|ok|ja|bitte|yo)\s+)*(?:(?:marvin|jarvis|jervis)[\s,!.:;-]+)?(?:bitte\s+)?(?:in\s+die\s+|in\s+den\s+|starte\s+(?:die\s+|den\s+)?|aktiviere\s+(?:die\s+|den\s+)?)?eingabe(?:modus)?(?:\s+(?:ein|an|starten|aktivieren))?(?:[\s,!.:;–-]+(.+))?[\s]*$/i;
const QUESTION_OR_COMPLAINT_RE = /(?:funktioniert|warum|wieso|nicht geht|kaputt|was ist|wo ist|\?)/i;

const SUBMIT_EXACT_RE = /^(?:(?:bitte|und|jetzt|sofort|mal|einfach|alles)\s+)*(?:die\s+|den\s+|das\s+)?(?:nachricht\s+|eingabe\s+|text\s+)?(?:absenden|abschicken|versenden|senden|enter|return|abschick)[\s.!?]*$/i;
const SUBMIT_TAIL_RE = /(?:[.!?,;–—]\s*(?:und\s+)?(?:bitte\s+|jetzt\s+)?|\s+und\s+(?:bitte\s+|jetzt\s+)?)(?:absenden|abschicken|versenden|enter|return)[\s.!?]*$/i;

const AI_DIRECT_RE = /^(?:(?:hey|hi|hallo|okay|ok|sag\s+mal|bitte)\s+)*(?:marvin|jarvis|jervis)\b[\s,!.:;-]+(.+)$/i;
const AI_COMPOSE_RE = /^(?:(?:bitte|mal)\s+)*(?:schreib(?:e|t)?\s+(?:ihm|ihr|denen|dem|der|da(?:rauf)?|mal|etwas|eine?\b)|formulier(?:e|t)?\b|antwort(?:e|et)?\s+(?:ihm|ihr|da(?:rauf)?|kurz|freundlich|höflich|knapp)|übersetz(?:e|t)?\b|frag(?:e|t)?\s+(?:ihn|sie|mal|nach)\b)/i;

const clean = (raw) => String(raw ?? '').trim().replace(/\s+/g, ' ');

/** Detect "Eingabe" / "Eingabe ein" / "Eingabemodus"; returns `{ tail }` or `null`. */
export function parseInputModeStart(raw) {
  const t = clean(raw);
  if (!t || QUESTION_OR_COMPLAINT_RE.test(t) || STOP_RE.test(t)) return null;
  const m = t.match(START_RE);
  if (!m) return null;
  const tail = clean(m[1] || '');
  if (tail && /^(?:warum|wie|wo|ob|nicht|ist)\b/i.test(tail)) return null;
  return { tail };
}

/** True when user says "Eingabe aus" / "Eingabemodus aus" / "Diktat aus". */
export function parseInputModeStop(raw) {
  const t = clean(raw);
  return !!t && STOP_RE.test(t);
}

/** Classify a spoken/live turn while Hybrid Input Mode is locked onto a field. */
export function parseInputModeTurn(raw) {
  const t = clean(raw);
  if (!t) return { kind: 'noop' };
  if (STOP_RE.test(t)) return { kind: 'stop' };
  if (SUBMIT_EXACT_RE.test(t)) return { kind: 'submit', text: '' };
  const direct = t.match(AI_DIRECT_RE);
  if (direct) {
    const inst = clean(direct[1]);
    if (STOP_RE.test(inst)) return { kind: 'stop' };
    if (SUBMIT_EXACT_RE.test(inst)) return { kind: 'submit', text: '' };
    return { kind: 'ai', instruction: inst };
  }
  if (AI_COMPOSE_RE.test(t)) return { kind: 'ai', instruction: t };
  const hasSubmitTail = SUBMIT_TAIL_RE.test(t);
  const body = hasSubmitTail ? clean(t.replace(SUBMIT_TAIL_RE, '')) : t;
  if (!body && hasSubmitTail) return { kind: 'submit', text: '' };
  return { kind: 'dictate', text: body, submit: hasSubmitTail };
}

/** Add natural spacing between consecutive dictated segments without breaking punctuation. */
export function formatDictatedChunk(text, { hasTyped = false, lastChar = '' } = {}) {
  const chunk = String(text ?? '');
  if (!chunk) return '';
  if (!hasTyped) return chunk;
  if (!lastChar || /[\s(\[{"'„‚\n]$/.test(lastChar)) return chunk;
  if (/^[.,!?;:)\]}"'“‘\n\s]/.test(chunk)) return chunk;
  return ` ${chunk}`;
}
