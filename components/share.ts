"use client";

/**
 * One tap, one link. On a phone this opens the share sheet (KakaoTalk, WhatsApp,
 * Messages, X — whatever the reader actually uses); on a desktop, or when the
 * browser has no share sheet to offer, it copies the line and the URL instead.
 *
 * The share sheet is asked for first and synchronously, because some browsers only
 * honour `navigator.share` while the tap is still in hand. A reader who opens the
 * sheet and changes their mind gets `dismissed`, not an error toast.
 */

export type ShareOutcome = "shared" | "copied" | "dismissed" | "failed";

export type ShareInput = {
  /** the card title, e.g. "Bangkok · Oct week 3" */
  title: string;
  /** the answer in one or two short lines — the numbers a friend needs */
  text: string;
  url: string;
};

export function canNativeShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/** clipboard API where it exists (https, has permission), else the old selection trick */
export async function copyToClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* blocked by permission or an insecure context — try the fallback */
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

export async function shareLink(input: ShareInput): Promise<ShareOutcome> {
  if (canNativeShare()) {
    try {
      // text only: Android apps prepend `title` to `text`, so passing both shows the
      // city and the answer twice in KakaoTalk and Messages
      await navigator.share({ text: input.text, url: input.url });
      return "shared";
    } catch (err) {
      if ((err as DOMException | undefined)?.name === "AbortError") return "dismissed";
      // a browser that advertises share but refuses it falls through to the clipboard
    }
  }
  return (await copyToClipboard(`${input.text}\n${input.url}`)) ? "copied" : "failed";
}
