const logo = `/brand/kanaku-logo.svg`;
const mark = `/brand/kanaku-mark.svg`;
const wordmark = `/brand/kanaku-logo-dark.svg`;

export const brandAssets = { logo, mark, wordmark };

export async function loadBrandImages() {
  const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => {
      image.onload = null;
      image.onerror = null;
      reject(new Error("The Kanaku logo took too long to load."));
    }, 4000);
    image.crossOrigin = "anonymous";
    image.onload = () => {
      clearTimeout(timer);
      if (!image.naturalWidth || !image.naturalHeight) {
        reject(new Error("The Kanaku logo has invalid dimensions."));
      } else resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      reject(new Error("The Kanaku logo could not be loaded."));
    };
    image.src = src;
  });
  return { logo: await load(logo) };
}
