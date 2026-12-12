// Optional webfonts must not prevent a receipt from being generated offline.
export async function preparePDFFonts(fonts: FontFaceSet | undefined, timeoutMs = 3000): Promise<void> {
  if (!fonts) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.allSettled([
        Promise.resolve().then(() => fonts.load('500 12px "Kanaku Tamil"', "தமிழ்")),
        Promise.resolve().then(() => fonts.load('500 12px "Kanaku Malayalam"', "മലയാളം")),
        Promise.resolve().then(() => fonts.load("900 31px Nunito")),
      ]),
      new Promise<void>(resolve => { timer = setTimeout(resolve, timeoutMs); }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
