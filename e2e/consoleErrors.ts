import type { Page } from '@playwright/test';

/** Captures uncaught page errors and shader compilation errors for one page. */
export function collectConsoleErrors(page: Page): { errors: string[] } {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Shader Error|THREE\.WebGLProgram/.test(msg.text())) errors.push(msg.text().slice(0, 500));
  });
  return { errors };
}
