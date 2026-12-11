// مصدر واحد لحركة القطع: لا نعتمد على transition قد يتخطاه المتصفح عند إنشاء DOM.
export const PIECE_TIME = Object.freeze({ swap: 220, fall: 420, shuffle: 440, transform: 260, clear: 50 });
export const cellTransform = (cell, size = 8) => `translate(${(((cell % size) + size) % size) * 100}%, ${Math.floor(cell / size) * 100}%)`;
export function travelFrames(from, to, kind, size = 8) {
  const start = cellTransform(from, size), end = cellTransform(to, size);
  if (kind !== 'fall') return [{ transform: start }, { transform: end }];
  return [
    { transform: start, offset: 0 },
    { transform: end, offset: .86 },
    { transform: `${end} translateY(3%)`, offset: .93 },
    { transform: end, offset: 1 },
  ];
}
