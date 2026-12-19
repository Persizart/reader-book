import { Book } from '../types';

export const newBook: Book = {
  id: 'sem-saida-chestnut-springs',
  title: 'Sem saída (Chestnut Springs)',
  genre: 'Romance',
  description: 'Uma história apaixonante passada em Chestnut Springs.',
  cover: null,
  chapters: [
    { title: 'Créditos', content: 'Conteúdo dos Créditos...', wordCount: 100 },
    { title: '1. Beau', content: 'Conteúdo do capítulo 1...', wordCount: 500 },
    // ... complete mapping of the provided JSON here
  ],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  isPublic: true
};
