// Точка входа фич Шмяка: модули ставят свои обёртки до того, как пользователь войдёт в комнату.
import { emit, wrap } from './core.js';
import { install as installVibe } from './vibe.js';

installVibe();

// Реакции из панели демки тоже идут в журнал: по ним считает вайб-барометр.
wrap('toast', (_, emoji) => emit('reaction', { by: 'me', emoji }));
