// act = the action pose. Its cx is the point of the picture that lines up with the middle of the idle pose, size its height beside the idle pose.
// The painted art and who made it. face = the part of the picture to show on cards: x, y, width as fractions.
const WOLF_LEAP = { src: 'art/wolf-act.webp', cx: 0.493, size: 0.910 };
const ART = {
  scene: { src: 'art/gate.jpg' },
  heroes: [
    { id: 'a', name: 'Lin Feng', robe: '#8d9a96', glow: 0x9ff5cf, src: 'art/sword.webp', act: { src: 'art/sword-act.webp', cx: 0.506, size: 0.776, face: [0.41, 0, 0.47] }, face: [0.27, 0, 0.56], move: 'Ten Thousand Swords', kind: 'swords', blurb: 'strikes every beast' },
    { id: 'b', name: 'Elder Bai', robe: '#4a2f63', glow: 0xc09aff, src: 'art/elder.webp', act: { src: 'art/elder-act.webp', cx: 0.501, size: 0.996, face: [0.33, 0, 0.6] }, face: [0.33, 0, 0.6], move: 'Eight Trigram Ward', kind: 'ward', blurb: 'blocks the next blow' },
    { id: 'c', name: 'Su Qingyue', robe: '#3c64a8', glow: 0x8fd0ff, src: 'art/woman.webp', act: { src: 'art/woman-act.webp', cx: 0.486, size: 0.997, face: [0.25, 0, 0.6] }, face: [0.25, 0, 0.53], move: 'Heavenly Thunder', kind: 'thunder', blurb: 'one crushing strike' },
  ],
  beasts: [
    { name: 'Demon Wolf', src: 'art/wolf.webp', act: WOLF_LEAP, hp: 60, size: 0.66, tint: 0xc9d2ea },
    { name: 'Demon Wolf', src: 'art/wolf.webp', act: WOLF_LEAP, hp: 60, size: 0.72 },
    { name: 'Wolf King', src: 'art/wolf.webp', act: WOLF_LEAP, hp: 150, size: 1.12, king: true, tint: 0xffd9d0 },
  ],
  credits: 'Merv made the characters, the wolf and the sect gate with an AI image generator. The effects and sound are made in code.',
};
