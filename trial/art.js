// The painted art and who made it. face = the part of the picture to show on cards: x, y, width as fractions.
const ART = {
  scene: { src: 'art/scene.jpg' },
  heroes: [
    { id: 'a', name: 'Murong Yi', realm: 'Qi Gathering 7', robe: '#a89c80', glow: 0xe8f4ff, src: 'art/hero-a.png', face: [0.17, 0, 0.66], move: 'Ten Thousand Swords', kind: 'swords', blurb: 'strikes every beast' },
    { id: 'b', name: 'Yuan Sanshan', realm: 'Foundation 4', robe: '#3f69a6', glow: 0x7fe0c4, src: 'art/hero-b.png', face: [0.17, 0, 0.66], move: 'Eight Trigram Ward', kind: 'ward', blurb: 'blocks the next blow' },
    { id: 'c', name: 'Long Tian', realm: 'Core 2', robe: '#b98a1e', glow: 0xb9a2ff, src: 'art/hero-c.png', face: [0.17, 0, 0.66], move: 'Heavenly Thunder', kind: 'thunder', blurb: 'one crushing strike' },
  ],
  beasts: [
    { name: 'Bone Fiend', src: 'art/beast-a.png', hp: 60, size: 0.8 },
    { name: 'Marsh Horror', src: 'art/beast-b.png', hp: 60, size: 0.8 },
    { name: 'Demon King', src: 'art/beast-c.png', hp: 150, size: 1.25, king: true },
  ],
  credits: 'The figures and mountains here are plain stand-ins made in code. Painted art comes next.',
};
