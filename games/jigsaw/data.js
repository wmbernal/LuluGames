export const LEVELS = [
  { id: "easy", label: "Fácil", iconImage: "../../assets/images/jigsaw/level-easy.svg", columns: 2, rows: 2 },
  { id: "medium", label: "Médio", iconImage: "../../assets/images/jigsaw/level-medium.svg", columns: 3, rows: 2 },
  { id: "hard", label: "Difícil", iconImage: "../../assets/images/jigsaw/level-hard.svg", columns: 4, rows: 2 },
];

export const THEMES = [
  {
    id: "animals",
    label: "Animais",
    iconImage: "../../assets/images/jigsaw/category-animals.svg",
    scenes: [
      { image: "../../assets/images/jigsaw/animals-1.svg", alt: "Um cachorro caramelo ao lado de uma bola rosa." },
      { image: "../../assets/images/jigsaw/animals-2.svg", alt: "Um gato cinza perto de uma tigela, com uma borboleta rosa." },
      { image: "../../assets/images/jigsaw/animals-3.svg", alt: "Um coelho branco ao lado de uma cenoura." },
      { image: "../../assets/images/jigsaw/animals-4.svg", alt: "Um pato amarelo nadando em uma lagoa." },
      { image: "../../assets/images/jigsaw/animals-5.svg", alt: "Uma ovelha de lã branca em um campo florido." },
    ],
  },
  {
    id: "fruits",
    label: "Frutas",
    iconImage: "../../assets/images/jigsaw/category-fruits.svg",
    scenes: [
      { image: "../../assets/images/jigsaw/fruits-1.svg?v=2", alt: "Uma maçã rosa sorridente em um campo." },
      { image: "../../assets/images/jigsaw/fruits-2.svg?v=2", alt: "Uma banana sorridente em um campo, com uma abelha." },
      { image: "../../assets/images/jigsaw/fruits-3.svg?v=2", alt: "Uma laranja sorridente em um campo." },
      { image: "../../assets/images/jigsaw/fruits-4.svg?v=2", alt: "Um morango sorridente em um campo." },
      { image: "../../assets/images/jigsaw/fruits-5.svg?v=2", alt: "Uma fatia de melancia sorridente, com borboleta e abelha." },
    ],
  },
  {
    id: "people",
    label: "Pessoas",
    iconImage: "../../assets/images/jigsaw/category-people.svg",
    scenes: [
      { image: "../../assets/images/jigsaw/people-1.svg", alt: "Uma criança sentada lendo um livro perto de uma árvore." },
      { image: "../../assets/images/jigsaw/people-2.svg", alt: "Uma criança regando flores em um vaso." },
      { image: "../../assets/images/jigsaw/people-3.svg", alt: "Uma criança pintando uma paisagem em um cavalete." },
      { image: "../../assets/images/jigsaw/people-4.svg", alt: "Uma criança segurando a linha de uma pipa rosa." },
      { image: "../../assets/images/jigsaw/people-5.svg", alt: "Uma criança com avental segurando uma colher sobre uma tigela." },
    ],
  },
];
