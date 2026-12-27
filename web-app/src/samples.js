// photos to try without having one of your own. from trashnet (MIT, Gary Thung and Mindy Yang), cropped, some turned, backgrounds cleaned up.
// these are the model's real answers, saved so they show up right away. rerun /predict on them if the model changes
export const samples = [
  {
    src: '/samples/bottle.webp', alt: 'an empty glass bottle',
    guesses: [{ class: 'white-glass', confidence: 0.6381 }, { class: 'plastic', confidence: 0.3612 }, { class: 'green-glass', confidence: 0.0004 }]
  },
  {
    src: '/samples/can.webp', alt: 'the top of an open drink can',
    guesses: [{ class: 'metal', confidence: 0.9941 }, { class: 'battery', confidence: 0.0053 }, { class: 'brown-glass', confidence: 0.0004 }]
  },
  {
    src: '/samples/eggs.webp', alt: 'an empty paper egg carton',
    guesses: [{ class: 'plastic', confidence: 0.5719 }, { class: 'metal', confidence: 0.1994 }, { class: 'paper', confidence: 0.0580 }]
  },
]
