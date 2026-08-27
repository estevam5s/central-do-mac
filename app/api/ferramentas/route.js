import { run } from '@/lib/sh';
import { homedir } from '@/lib/safety';

export const dynamic = 'force-dynamic';
const HOME = homedir();

/** Gerenciadores e runtimes que valem detectar, com o comando de cada um. */
const FERRAMENTAS = [
  { chave: 'brew',     nome: 'Homebrew',  versao: ['brew', ['--version']],  listar: 'brew list --versions', limpar: 'brew cleanup --prune=all', remover: 'brew uninstall --zap <nome>', atualizar: 'brew upgrade' },
  { chave: 'npm',      nome: 'npm',       versao: ['npm', ['-v']],          listar: 'npm ls -g --depth=0',  limpar: 'npm cache clean --force', remover: 'npm rm -g <pacote>', atualizar: 'npm update -g' },
  { chave: 'pnpm',     nome: 'pnpm',      versao: ['pnpm', ['-v']],         listar: 'pnpm ls -g --depth=0', limpar: 'pnpm store prune', remover: 'pnpm rm -g <pacote>', atualizar: 'pnpm update -g' },
  { chave: 'yarn',     nome: 'Yarn',      versao: ['yarn', ['-v']],         listar: 'yarn global list',     limpar: 'yarn cache clean', remover: 'yarn global remove <pacote>', atualizar: 'yarn global upgrade' },
  { chave: 'bun',      nome: 'Bun',       versao: ['bun', ['-v']],          listar: 'bun pm ls -g',         limpar: 'rm -rf ~/.bun/install/cache', remover: 'bun remove -g <pacote>', atualizar: 'bun upgrade' },
  { chave: 'pip3',     nome: 'pip',       versao: ['pip3', ['--version']],  listar: 'pip3 list',            limpar: 'pip3 cache purge', remover: 'pip3 uninstall <pacote>', atualizar: 'pip3 install -U <pacote>' },
  { chave: 'uv',       nome: 'uv',        versao: ['uv', ['--version']],    listar: 'uv tool list',         limpar: 'uv cache clean', remover: 'uv tool uninstall <nome>', atualizar: 'uv self update' },
  { chave: 'conda',    nome: 'Conda',     versao: ['conda', ['--version']], listar: 'conda env list',       limpar: 'conda clean --all', remover: 'conda env remove -n <env>', atualizar: 'conda update --all' },
  { chave: 'cargo',    nome: 'Cargo',     versao: ['cargo', ['--version']], listar: 'cargo install --list', limpar: 'cargo cache -a', remover: 'cargo uninstall <nome>', atualizar: 'rustup update' },
  { chave: 'go',       nome: 'Go',        versao: ['go', ['version']],      listar: 'ls $(go env GOPATH)/bin', limpar: 'go clean -cache -modcache', remover: 'rm $(go env GOPATH)/bin/<nome>', atualizar: 'go install <pkg>@latest' },
  { chave: 'gem',      nome: 'RubyGems',  versao: ['gem', ['-v']],          listar: 'gem list',             limpar: 'gem cleanup', remover: 'gem uninstall <gem>', atualizar: 'gem update' },
  { chave: 'docker',   nome: 'Docker',    versao: ['docker', ['--version']],listar: 'docker system df',     limpar: 'docker system prune -a --volumes', remover: 'docker rmi <imagem>', atualizar: 'docker pull <imagem>' },
  { chave: 'nvm',      nome: 'nvm',       versao: null, caminho: `${HOME}/.nvm/nvm.sh`, listar: 'nvm ls', limpar: 'nvm cache clear', remover: 'nvm uninstall <versao>', atualizar: 'nvm install --lts' },
  { chave: 'ollama',   nome: 'Ollama',    versao: ['ollama', ['--version']],listar: 'ollama list',          limpar: 'ollama rm <modelo>', remover: 'ollama rm <modelo>', atualizar: 'ollama pull <modelo>' },
  { chave: 'xcodebuild', nome: 'Xcode CLT', versao: ['xcodebuild', ['-version']], listar: 'xcrun simctl list', limpar: 'rm -rf ~/Library/Developer/Xcode/DerivedData', remover: 'xcrun simctl delete unavailable', atualizar: 'softwareupdate --install -a' },
  { chave: 'git',      nome: 'Git',       versao: ['git', ['--version']],   listar: 'git config --global --list', limpar: 'git gc --aggressive --prune=now', remover: null, atualizar: null },
];

const CAMINHOS = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin', `${HOME}/.local/bin`, `${HOME}/.cargo/bin`, `${HOME}/.bun/bin`, '/opt/anaconda3/bin', '/usr/sbin'];

async function achar(bin) {
  for (const dir of CAMINHOS) {
    const r = await run('test', ['-x', `${dir}/${bin}`], { timeout: 3000 });
    if (r.code === 0) return `${dir}/${bin}`;
  }
  // ultima tentativa: nvm
  const nvm = await run('sh', ['-c', `ls -d ${HOME}/.nvm/versions/node/*/bin/${bin} 2>/dev/null | tail -1`], { timeout: 4000 });
  const p = nvm.stdout.trim();
  return p || null;
}

export async function GET() {
  const achadas = await Promise.all(FERRAMENTAS.map(async (f) => {
    if (f.caminho) {
      const r = await run('test', ['-f', f.caminho], { timeout: 3000 });
      return { ...f, instalado: r.code === 0, versaoTexto: r.code === 0 ? 'script em ~/.nvm' : '', bin: f.caminho, versao: undefined };
    }
    const bin = await achar(f.versao[0]);
    if (!bin) return { ...f, instalado: false, versao: undefined };
    const v = await run(bin, f.versao[1], { timeout: 10000 });
    return {
      ...f, instalado: true, bin,
      versaoTexto: (v.stdout || v.stderr).trim().split('\n')[0].slice(0, 60),
      versao: undefined,
    };
  }));

  return Response.json({
    ferramentas: achadas.sort((a, b) => (b.instalado - a.instalado) || a.nome.localeCompare(b.nome)),
    instaladas: achadas.filter((f) => f.instalado).length,
  });
}
