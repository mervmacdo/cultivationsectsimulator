// The painted art and who made it. face = the part of the picture to show on cards: x, y, width as fractions.
const ART = {
  scene: { src: 'art/gate.jpg' },
  heroes: [
    { id: 'a', name: 'Lin Feng', robe: '#8d9a96', glow: 0x9ff5cf, src: 'art/sword.webp', face: [0.27, 0, 0.56], move: 'Ten Thousand Swords', kind: 'swords', blurb: 'strikes every beast' },
    { id: 'b', name: 'Elder Bai', robe: '#4a2f63', glow: 0xc09aff, src: 'art/elder.webp', face: [0.33, 0, 0.6], move: 'Eight Trigram Ward', kind: 'ward', blurb: 'blocks the next blow' },
    { id: 'c', name: 'Su Qingyue', robe: '#3c64a8', glow: 0x8fd0ff, src: 'art/woman.webp', face: [0.25, 0, 0.53], move: 'Heavenly Thunder', kind: 'thunder', blurb: 'one crushing strike' },
  ],
  beasts: [
    { name: 'Demon Wolf', src: 'art/wolf.webp', hp: 60, size: 0.66, tint: 0xc9d2ea },
    { name: 'Demon Wolf', src: 'art/wolf.webp', hp: 60, size: 0.72 },
    { name: 'Wolf King', src: 'art/wolf.webp', hp: 150, size: 1.12, king: true, tint: 0xffd9d0 },
  ],
  credits: 'Merv made the characters, the wolf and the sect gate with an AI image generator. The effects and sound are made in code.',
};
