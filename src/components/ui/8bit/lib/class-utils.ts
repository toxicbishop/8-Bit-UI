const BORDER_WIDTH_OR_STYLE_RE =
  /^border(?:-[trblxyse])?(?:-(?:0|2|4|6|8|solid|dashed|dotted|double|none|\[\d+(?:px|rem|em)?\]))?$/;

const OUTER_WRAPPER_CLASS_RE =
  /^(?:w-|min-w-|max-w-|h-|min-h-|max-h-|size-|m-|mx-|my-|mt-|mr-|mb-|ml-|ms-|me-|-m(?:[xytrblse])?-|col-|row-|flex-(?:1|auto|initial|none)$|grow(?:-\d+)?$|shrink(?:-\d+)?$|basis-|self-|justify-self-|place-self-|order-|relative$|absolute$|fixed$|sticky$|static$|inset-|top-|right-|bottom-|left-|z-|overflow-|shadow(?:-|$)|pixel-shadow(?:-|$)|bg-|border-|opacity-|animate-|transition(?:-|$)|duration-|delay-|ease-|hidden$|block$|inline-block$)/;

const HEIGHT_CLASS_RE = /^(?:h-|size-)/;
const BAR_HEIGHT_CLASS_RE = /^h-(?:\d+(?:\.\d+)?|\[[^\]]+\]|full|auto|px)$/;

function stripVariantPrefixes(token: string): string {
  return token.replace(/^(?:(?:[a-z0-9-]+|\[[^\]]+\]):)+/i, "");
}

export function extractHeightClasses(className?: string): string[] {
  if (!className) {
    return [];
  }

  return className
    .trim()
    .split(/\s+/)
    .filter((token) => BAR_HEIGHT_CLASS_RE.test(stripVariantPrefixes(token)));
}

export function splitPixelWrapperClasses(className?: string): {
  outerClasses: string[];
  innerClasses: string[];
  hasHeightClass: boolean;
} {
  if (!className) {
    return { outerClasses: [], innerClasses: [], hasHeightClass: false };
  }

  const tokens = className.trim().split(/\s+/).filter(Boolean);
  const outerClasses: string[] = [];
  const innerClasses: string[] = [];
  let hasHeightClass = false;

  for (const token of tokens) {
    const base = stripVariantPrefixes(token);

    if (BORDER_WIDTH_OR_STYLE_RE.test(base)) {
      continue;
    }

    if (OUTER_WRAPPER_CLASS_RE.test(base)) {
      outerClasses.push(token);
      if (HEIGHT_CLASS_RE.test(base)) {
        hasHeightClass = true;
      }
    } else {
      innerClasses.push(token);
    }
  }

  return { outerClasses, innerClasses, hasHeightClass };
}
