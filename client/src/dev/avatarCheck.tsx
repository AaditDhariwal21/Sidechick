// The style page's avatar check: every face detail against every hair, eyes and
// mouth, pixel by pixel. Each part is drawn on its own and the drawings are
// compared. Development only, like the rest of the style page.

import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AVATAR_CHOICES, AVATAR_PARTS } from "../ui/Avatar";

/** Pixels across the 100-unit square. */
const SIZE = 200;
const SCALE = SIZE / 100;
/** How far every face detail keeps from the face's edge, in units. */
export const MARGIN = 3.5;
/** Enough ink to see. Softer pixels are only the edges' smoothing. */
const SEEN = 40;

type Mask = Uint8Array;

async function draw(part: ReactNode): Promise<Mask> {
  const svg = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width={SIZE} height={SIZE}>
      {part}
    </svg>,
  );
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, SIZE, SIZE);
  const mask = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < mask.length; i++) mask[i] = data[i * 4 + 3]! > SEEN ? 1 : 0;
  return mask;
}

/** The face less a band all round its edge. */
function inset(face: Mask, units: number): Mask {
  const r = Math.round(units * SCALE);
  const disc: [number, number][] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) disc.push([dx, dy]);
  const inner = new Uint8Array(face.length);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      inner[y * SIZE + x] = disc.every(([dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        return nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && face[ny * SIZE + nx] === 1;
      })
        ? 1
        : 0;
  return inner;
}

const meets = (a: Mask, b: Mask) => a.some((v, i) => v === 1 && b[i] === 1);
const outside = (a: Mask, area: Mask) => a.some((v, i) => v === 1 && area[i] === 0);

export interface CheckResult {
  /** Face details times the other options each was checked against. */
  pairs: number;
  problems: string[];
}

/**
 * Every face detail must sit inside the face, at least MARGIN from its edge,
 * and must not touch any eyes, eyewear or eye patch, or any hair. Details on
 * the skin must not touch any mouth either; a beard and stubble lie behind the
 * mouth, and a moustache over it, so those are left out of the mouth check.
 */
export async function checkAvatarParts(): Promise<CheckResult> {
  const { head, hair, eyes, mouths, details } = AVATAR_PARTS;
  const face = await draw(<path d={head} fill="#000" />);
  const inner = inset(face, MARGIN);
  const hairs = await Promise.all(hair.map((h) => draw(h.front)));
  const eyeses = await Promise.all(eyes.map((e) => draw(e)));
  const mouthes = await Promise.all(mouths.map((m) => draw(m)));
  const problems: string[] = [];
  let pairs = 0;
  for (const [d, detail] of details.entries()) {
    if (d === 0) continue;
    const name = AVATAR_CHOICES.details[d];
    const all = await draw(
      <>
        {detail.skin}
        {detail.under}
        {detail.over}
      </>,
    );
    if (outside(all, inner)) problems.push(`${name}: closer than ${MARGIN} to the face's edge`);
    hairs.forEach((h, i) => {
      pairs++;
      if (meets(all, h)) problems.push(`${name} touches ${AVATAR_CHOICES.hair[i]} hair`);
    });
    eyeses.forEach((e, i) => {
      pairs++;
      if (meets(all, e)) problems.push(`${name} touches ${AVATAR_CHOICES.eyes[i]}`);
    });
    const skin = detail.skin ? await draw(detail.skin) : null;
    mouthes.forEach((m, i) => {
      pairs++;
      if (skin && meets(skin, m)) problems.push(`${name} touches the ${AVATAR_CHOICES.mouth[i]} mouth`);
    });
  }
  return { pairs, problems };
}
