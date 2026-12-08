import { AcademicEngine } from './src/logic/AcademicEngine.js';

const raw = `
1 INTRODUÇÃO
2 DESENVOLVIMENTO
2.1 TÓPICO 1
2.2 TÓPICO 2
2.2.1 Subtópico
2.2.2 Subtópico
2.2.3 Subtópico
2.3 TÓPICO 3
2.3.1 Subtópico
3 CAPÍTULO 3
3.1 TÓPICO 1
3.1.1 Subtópico
3.2 TÓPICO 2
4 CAPÍTULO 4
4.1 TÓPICO 1
4.1.1 Subtópico
4.1.2 Subtópico
4.2 TÓPICO 2
4.2.1 Subtópico
4.2.2 Subtópico
4.2.3 Subtópico
4.3 TÓPICO 3
4.3.1 Subtópico
5 CAPÍTULO 5
5.1 TÓPICO 1
5.1.1 Subtópico
5.1.2 Subtópico
5.1.3 Subtópico
5.2 TÓPICO 2
5.2.1 Subtópico
5.2.2 Subtópico
6 CAPÍTULO 6
6.1 TÓPICO 1
6.1.1 Subtópico
6.2 TÓPICO 2
6.2.1 Subtópico
6.2.2 Subtópico
6.2.3 Subtópico
6.3 TÓPICO 3
6.3.1 Subtópico
6.3.2 Subtópico
7 CONCLUSÃO
`;

console.log(AcademicEngine.parseChapters(raw));
