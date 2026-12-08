import { AcademicEngine } from './src/logic/AcademicEngine.js';

const raw = `
4.3.1 Subtópico
5
5.1 Tópico
`;

console.log(AcademicEngine.parseChapters(raw));
