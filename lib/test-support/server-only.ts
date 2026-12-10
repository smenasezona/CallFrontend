// Заглушка пакета server-only для vitest: настоящий модуль бросает ошибку вне серверного
// рендера Next, а юнит-тесты lib/session-token.ts запускаются в Node. См. vitest.config.ts.
export {};
