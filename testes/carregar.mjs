// o projeto não é "type": module; isto lê lib/*.js como módulo só nos testes
import { registerHooks } from 'node:module';
registerHooks({ load(u, c, n) { return /\/lib\/\w+\.js$/.test(u) && !u.includes('node_modules') ? n(u, { ...c, format: 'module' }) : n(u, c); } });
