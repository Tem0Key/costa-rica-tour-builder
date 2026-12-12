import { BOOKLET_CHAPTERS } from './booklet';
import { LANDING_PHOTO, STANDARD_TOURS, TRIP_STYLES } from './tours';

// Order by the first place a visitor can need a photo. Many tours use the same
// frame for the selector, the hero, a later stop and a chapter in the book.
const covers = new Set([LANDING_PHOTO.image, ...TRIP_STYLES.map((card) => card.image)]);
const gallery = [
  ...new Set([
    ...covers,
    ...Object.values(STANDARD_TOURS).flatMap(({ hero, sections, cta }) =>
      [hero, ...sections, cta].map((photo) => photo.image),
    ),
    ...BOOKLET_CHAPTERS.map((chapter) => chapter.image),
  ]),
];
const firstBatch = Math.max(covers.size, Math.ceil(gallery.length * 0.75));

export const HOME_PHOTOS = {
  initial: gallery.slice(0, firstBatch),
  // Keep the landing image for the reveal. The moving strips use only the first batch.
  strips: gallery.slice(1, firstBatch),
  later: gallery.slice(firstBatch),
};
