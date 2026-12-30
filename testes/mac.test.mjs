import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { acharDuplicados, agirDocker, agirServico, aspas, buscar, consulta, controlar, dataDoLast, lerStatus, semSegredo } from '../lib/mac.js';
import { lerRede, preverDisco, resumir } from '../lib/serie.js';

test('segredo não aparece em registro', () => {
  for (const s of ['ghp_' + 'a'.repeat(36), 'password=abcd1234', '"token": "zzzz9999"', 'Authorization: Bearer abcdefgh12345', 'postgres://u:segredo99@h/b', '123456789:' + 'A'.repeat(35)]) assert.match(semSegredo(`x ${s} y`), /escondid[ao]/, s);
  assert.doesNotMatch(semSegredo('postgres://u:segredo99@h/b'), /segredo99/);
  assert.equal(semSegredo('Porta 4177 aberta às 10:20'), 'Porta 4177 aberta às 10:20');
});
test('busca não deixa o texto sair das aspas', () => {
  assert.equal(consulta({ q: 'a" || kMDItemFSName == "*' }).match(/(?<!\\)"/g).length % 2, 0);
  assert.equal(consulta({}), ''); assert.match(consulta({ q: 'x', tipo: 'pdf', minMB: 2 }), /com\.adobe\.pdf.*2097152/);
  assert.doesNotMatch(consulta({ tipo: 'constructor' }), /undefined|function/);
});
test('AppleScript recebe texto escapado', () => assert.equal(aspas('a"\\b'), '"a\\"\\\\b"'));
test('ações recusam o que não conhecem', async () => {
  assert.ok((await agirDocker('rm', 'a'.repeat(12))).erro); assert.ok((await agirDocker('stop', '--all')).erro);
  assert.ok((await agirServico('parar', '../x')).erro); assert.ok((await agirServico('parar', 'com.centraldomac.agente')).erro);
  assert.ok((await controlar({ acao: 'abrirSite', texto: 'file:///etc/passwd' })).erro); assert.ok((await controlar({ acao: 'abrirApp', valor: '/tmp/x.app' })).erro);
  assert.ok((await controlar({ acao: 'mostrar', texto: '/etc/hosts' })).erro); assert.ok((await controlar({ acao: 'nada' })).erro);
});
test('estado do git', () => {
  assert.deepEqual(lerStatus('## main...origin/main [ahead 2, behind 1]\n M a\n?? b\n'), { ramo: 'main', remoto: 'origin/main', frente: 2, atras: 1, mudados: 1, novos: 1 });
  assert.equal(lerStatus('## No commits yet on main\n').ramo, 'main');
});
test('duplicados: conteúdo igual, nome repetido e atalho', async () => {
  const d = await fs.mkdtemp(path.join(os.tmpdir(), 'dup-')), a = Buffer.alloc(300000, 1), b = Buffer.from(a); b[150000] = 2; // difere só no meio
  await fs.mkdir(path.join(d, 'node_modules'));
  await Promise.all([fs.writeFile(path.join(d, '1'), a), fs.writeFile(path.join(d, '2'), a), fs.writeFile(path.join(d, '3'), b), fs.writeFile(path.join(d, 'node_modules', '4'), a)]);
  await fs.link(path.join(d, '1'), path.join(d, '5')); await fs.symlink(path.join(d, '1'), path.join(d, '6'));
  const r = await acharDuplicados(d, 1000); assert.equal(r.total, 1); assert.equal(r.grupos[0].arquivos.length, 2); assert.equal(r.sobra, 300000);
});
test('série: resumo e previsão', () => {
  const l = Array.from({ length: 1440 }, (_, i) => ({ t: 1e12 + i * 60000, cpu: i % 100, mem: 50, swap: 0, livre: 100e9 - i * 1e7, bat: null, rx: 1, tx: 1 }));
  const r = resumir(l); assert.ok(r.length <= 241 && r.length > 200); assert.equal(r[0].bat, null);
  const p = preverDisco(l); assert.ok(Math.abs(p.porDia + 14.4e9) < 1e6); assert.equal(p.dias, 5); assert.ok(preverDisco(l.slice(0, 100)).pouco); assert.deepEqual(resumir([]), []);
});
test('rede lê só a placa', () => assert.deepEqual(lerRede('Name Mtu Network Address Ipkts Ierrs Ibytes Opkts Oerrs Obytes Coll\nen0 1500 <Link#11> aa:bb 10 0 5000 9 0 700 0\nen0 1500 192.168.0 192.168.0.2 10 - 5000 9 - 700 -'), { e: 5000, s: 700 }));
test('busca vazia não lê nada', async () => assert.deepEqual(await buscar({}), { itens: [], total: 0 }));
test('data do last sem ano', () => { const a = new Date(2027, 0, 2).getTime(); assert.equal(dataDoLast('reboot time    Mon Dec 28 17:11', a), new Date(2026, 11, 28, 17, 11).getTime()); assert.equal(dataDoLast('wtmp begins', a), null); });
