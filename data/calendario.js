(() => {
const mem = (date, photos, content) => ({ date, photos, content });

window.CALENDARIO = [
  { day: 1, type: 'Pergunta', content: 'Qual é o aspeto em que mais te sentes amada?' },
  { day: 2, type: 'Memória', ...mem('8 de julho', [
    { src: './assets/fotos/dia2-praia.jpg', title: 'Um dia de praia', description: 'Um dia na praia juntos: o mar e a areia ganharam outro sentido quando estávamos os dois.' },
    { src: './assets/fotos/dia2-desenho.jpg', title: 'Um desenho ao sol', description: 'Apenas nós noutro universo a viver como galinhas e a criar pintainhos.' }
  ], 'Sempre odiei a praia, o conceito todo de sujar os pés, sair com sal colado ao corpo. Era obrigado a ir desde criança, mas quando fomos juntos comecei a perceber qual era o conceito: relaxar, ter um espaço ao ar livre com a pessoa de quem mais gostamos. E se esse for mesmo o conceito, espero que saibas que a minha escolha de com quem passar esse tempo és tu.') },
  { day: 3, type: 'Encontro', content: 'Encontro mistério revelado: Pôr do sol no Ginjal' },
  { day: 4, type: 'Vale', content: 'Vale: Controle total da música' },
  { day: 5, type: 'Pergunta', content: 'Qual dirias que é a melhor palavra para descrever o nosso relacionamento?' },
  { day: 6, type: 'Encontro', content: 'Encontro mistério revelado: Piquenique no Parque da Paz' },
  { day: 7, type: 'Memória', ...mem('18 de julho', [
    { src: './assets/fotos/dia7-skatepark1.jpg', title: 'No skatepark', description: 'Mais um dia em Campolide.' },
    { src: './assets/fotos/dia7-ombro.jpg', title: 'Já sei que dou-te sono', description: 'Um instante tranquilo, encostada a dormir no teu ombro e estarei sempre aqui pra te acolher e proteger quando estiveres cansada ou precisares de aterrar.' },
    { src: './assets/fotos/dia7-skate2.jpg', title: 'Mais uma volta', description: 'Mais um dia a cair mas com um sorriso por estares por perto.' }
  ], 'Lembro-me de nunca ter coragem de andar sozinho no skatepark, mas tu nunca reclamaste disso. Sempre me apoiaste e estiveste lá a segurar a minha mão, a desafiar-me a enfrentar e fazer o que mais gostava sem ouvir julgamentos. As horas que passavas a acreditar em mim nos truques, vídeos e em cada sorriso fizeram-me mais forte. Tenho tudo a agradecer a ti por me fazeres acreditar em mim mesmo.') },
  { day: 8, type: 'Vale', content: 'Vale: Lanche na Pizza Hut' },
  { day: 9, type: 'Encontro', content: 'Encontro mistério revelado: Surf' },
  { day: 10, type: 'Pergunta', content: 'Algo que sempre quiseste fazer juntos como casal, mas nunca fizemos?' },
  { day: 11, type: 'Memória', ...mem('30 de novembro', [
    { src: './assets/fotos/dia11-bolo.jpg', title: '17 years later', description: 'Ver-te crescer' }
  ], 'Sei que foi há pouco, mas algo que guardo no coração é como me incluis no teu crescimento, e é incrível como tenho esta possibilidade de ver-te crescer como mulher, como namorada e como pessoa.') },
  { day: 12, type: 'Poema', title: 'Realce dos Pormenores', content:  `Gosto do beicinho que aparece
quando pensas ou te queres explicar,
e daquele pequeno vinco leve
que ninguém mais parece notar.

Gosto quando o sorriso vem inteiro,
honesto, sem pressa e sem disfarce,
e desenha as covinhas no rosto
no exato instante em que ele nasce.

Gosto do jeito que soltas o ar devagar
e respiras fundo quando me abraças,
como se o peso do dia inteiro
caisse ali, sem deixar traças.

Faz-me bem saber que sou eu quem vê
o que o resto do mundo deixa escapar
uma realidade nossa, quieta,
que só existe no nosso olhar.

Que eu nunca perca o hábito atento
de reparar no que faz o teu jeito,
e continue sempre a guardar
esses detalhes no meu peito.` },
  { day: 13, type: 'Vale', content: "Vale: Carta branca (um 'sim' a qualquer decisão e ideia espontânea que tiveres)" },
  { day: 14, type: 'Encontro', content: 'Encontro mistério revelado: Desafio da loja de 1 euro (compramos várias coisas com máximo de gasto de 10 euros e depois tentamos fazer uma prenda à mão com o que comprámos)' },
  { day: 15, type: 'Pergunta', content: 'Para ti qual foi o momento mais marcante da nossa relação?' },
  { day: 16, type: 'Memória', ...mem('16 de julho', [
    { src: './assets/fotos/dia16-cantar.jpg', title: 'Uma canção', description: 'A minha RockStar.' }
  ], 'Talvez nunca te disse o que significava para mim, mas sempre valorizei muito como me incluías na tua família. As saídas, as conversas, os pequenos momentos tornam-se grandes quando são ao lado de pessoas maravilhosas como tu.') },
  { day: 17, type: 'Vale', content: 'Vale: À distância (uma chamada em que tu decides o que fazemos: jogamos, ouvimos e vemos)' },
  { day: 18, type: 'Encontro', content: 'Encontro mistério revelado: Patins no gelo na Wonderland Lisboa' },
  { day: 19, type: 'Pergunta', content: 'Para ti qual foi o momento mais especial que já vivemos juntos?' },
  { day: 20, type: 'Poema', title: 'Fenix em Brasa', content: `O teu olhar de outono guarda tons que nunca cheguei a esquecer,
folhas quentes de memória onde os dias resumiam-se a falar de juntos envelhecer
Mas perdi-me do meu objetivo de merecer o teu ser e conhecer o teu florescer

O teu cabelo flamejante arde suave na lembrança,
um pôr de sol que ilumina o que o tempo não alcança
Mas perdi-me do meu objetivo de criança de herança de uma vida em aliança

E o teu sorriso de mil sois, pra qualquer efeito aceito o conceito do imperfeito
sempre aquecerá o sujeito do meu peito
Mas perdi-me do meu objetivo de acordar contigo no parapeito, satisfeito com o nosso jeito

A nossa história nunca teve chão que fosse estável,
Uma narrativa improvável uma situação entre amigavel e amavel

Cometi estes erros, como hei de me perdoar?
Mas tu perdoaste, sem sequer hesitar
Talvez precisasse de calma, pra ganhar o coração certo e avançar com a alma

Sempre há um “mas”, talvez este fosse necessário
Porque no final de tudo, faz um bom final no nosso diario` },
  { day: 21, type: 'Prenda', content: 'Fale com o seu menino Rafael Boboca de Souza para discutir como procederam sobre a recibimento da prenda presencialmente' },
  { day: 22, type: 'Memória', ...mem('6 de julho', [
    { src: './assets/fotos/dia22-beijo.jpg', title: 'Um beijo na bochecha', description: 'Dia ocupado ou Coraçao ocupado?.' }
  ], 'Os dias contigo baseiam-se em fazer memórias, e neste dia fizemos várias. Como sempre alinhaste em tudo: fomos à piscina mesmo com o frio que estava, andámos de bike, jogámos ping-pong, falhámos miseravelmente a fazer panquecas e fomos ver patinhos num lago. Tu fazes cada dia especial e, mesmo sem estas atividades, sei que teria feito um grande dia e memória apenas pela tua presença. Eu amo-te muito ;)') },
  { day: 23, type: 'Prenda', content: 'Fale com o seu menino Rafael Boboca de Souza para discutir como procederam sobre a recibimento da prenda presencialmente' },
  { day: 24, type: 'Encontro', content: 'Encontro mistério revelado: Noite de cinema onde quisermos (casa ou cinema), onde entra o vale de escolhermos gomas que o outro mais gosta, snacks e bebida' },
  { day: 25, type: 'Prenda', content: 'Fale com o seu menino Rafael Boboca de Souza para discutir como procederam sobre a recibimento da prenda presencialmente' }
];

window.FOTOS_PERMANENTES = [
  {
    src: './assets/fotos/foto-passeio.png',
    title: 'Um dia simples daqueles',
    description: 'Apenas nós, comida e nós.'
  },
  {
    src: './assets/fotos/foto-cao.png',
    title: 'Shimi e o seu animal de estimação',
    description: 'O teu segundo namorado.'
  },
  {
    src: './assets/fotos/foto-por-do-sol.png',
    title: 'What Is Love?',
    description: 'Lado a lado enquanto nos deparamos com uma questão mais profunda: O que é o amor? Contigo ao meu lado enquanto o céu caia dourado, a resposta era simples: é ter alguém que ama-te como tu amas, sem barreiras, sem línguagem e sem medo.'
  }
];

window.RETRATO_PERMANENTE = {
  src: './assets/fotos/retrato-inspiracao.jpg',
  title: 'A minha pessoa favorita e inspiração de vida',
  description: 'Um retrato do amor, feito para ti e para ser guardado para sempre nesta parede. A inspiração que me faz querer ser melhor todos os dias, a pessoa que me faz sentir amado e a quem quero dar o mundo. Obrigado por seres tu, e por me deixares ser eu ao teu lado.'
};

window.STORAGE_KEY = 'dezembro-para-ti-prendas-abertas-v1';
})();
