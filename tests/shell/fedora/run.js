// Runs the smoke test (tests/shell/smoke.js) in Fedora containers, one per GNOME release, so every release that
// metadata.json's shell-version names is started and looked at, not only the one on this machine (S1). Each container
// runs alone with at most 4 CPUs, so the machine keeps room for other work; a full run belongs on a machine meant for
// heavy jobs (S23). Uses podman, or docker where podman is missing. Node runs this part, so a machine without GNOME
// can run it; inside the container, inside.js runs in GJS.
//
//   make pack && node tests/shell/fedora/run.js [--out DIR] [GNOME release ...]
//
// Without releases it runs every one in shell-version. DIR (by default a new folder in the temporary directory) gets
// summary.txt, and per release build-<release>.log and gnome-<release>/ with smoke.log, version.txt and the screenshots.
import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..', '..');
const metadata = JSON.parse(readFileSync(join(root, 'metadata.json'), 'utf8'));

// The Fedora release that ships each GNOME release (Fedora's release notes).
const FEDORA = { 45: 39, 46: 40, 47: 41, 48: 42, 49: 43, 50: 44, 51: 45 };
const CPUS = 4;

// Runs a command to its end; its output goes to a file when one is given, else to this terminal.
function run(argv, output = null) {
  const fd = output ? openSync(output, 'w') : null;
  try {
    const result = spawnSync(argv[0], argv.slice(1), { stdio: fd === null ? 'inherit' : ['ignore', fd, fd] });
    return result.status ?? 1;
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

const readText = (path) => (existsSync(path) ? readFileSync(path, 'utf8').trim() : '');

const isInstalled = (program) => spawnSync(program, ['--version'], { stdio: 'ignore' }).status === 0;

// Builds the image of one GNOME release, runs the smoke test in it, and says how it went in one line.
function test(engine, out, gnome) {
  const fedora = FEDORA[gnome];
  if (!fedora) return { passed: false, line: `GNOME ${gnome}: no Fedora release known for it` };
  const image = `drawing-mode-toggle-smoke:gnome-${gnome}`;
  const build = [engine, 'build', '--build-arg', `FEDORA=${fedora}`, '-t', image, '-f', join(here, 'Containerfile'), here];
  if (run(build, join(out, `build-${gnome}.log`)) !== 0)
    return { passed: false, line: `GNOME ${gnome}: the image did not build (build-${gnome}.log)` };

  const results = join(out, `gnome-${gnome}`);
  mkdirSync(results, { recursive: true });
  // podman keeps SELinux from relabeling the checkout; docker on a host without SELinux needs nothing.
  const labels = engine === 'podman' ? ['--security-opt', 'label=disable'] : [];
  const mounts = ['-v', `${root}:/src:ro`, '-v', `${results}:/out`];
  const status = run([
    engine,
    'run',
    '--rm',
    `--cpus=${CPUS}`,
    '--shm-size=1g',
    ...labels,
    ...mounts,
    image,
    'gjs',
    '-m',
    '/src/tests/shell/fedora/inside.js',
  ]);
  const version = readText(join(results, 'version.txt'));
  const where = `Fedora ${fedora}, ${version || 'no GNOME Shell version'}`;
  if (Number(version.match(/(\d+)\./)?.[1]) !== gnome)
    return { passed: false, line: `GNOME ${gnome} (${where}): the image has another GNOME release` };
  if (status !== 0) return { passed: false, line: `GNOME ${gnome} (${where}): failed, exit ${status} (gnome-${gnome}/smoke.log)` };
  return { passed: true, line: `GNOME ${gnome} (${where}): passed` };
}

function main() {
  const zip = join(root, 'dist', `${metadata.uuid}.shell-extension.zip`);
  if (!existsSync(zip)) {
    console.error(`${zip} is missing; run make pack first.`);
    return 2;
  }
  const args = process.argv.slice(2);
  const outIndex = args.indexOf('--out');
  const out = resolve(outIndex >= 0 ? args.splice(outIndex, 2)[1] : mkdtempSync(join(tmpdir(), 'drawing-mode-fedora-')));
  mkdirSync(out, { recursive: true });
  const releases = (args.length > 0 ? args : metadata['shell-version']).map(Number);
  const engine = isInstalled('podman') ? 'podman' : 'docker';

  const lines = [];
  let passed = true;
  for (const gnome of releases) {
    const result = test(engine, out, gnome);
    console.log(result.line);
    lines.push(result.line);
    passed &&= result.passed;
  }
  writeFileSync(join(out, 'summary.txt'), `${lines.join('\n')}\n`);
  console.log(`Results: ${out}`);
  return passed ? 0 : 1;
}

process.exitCode = main();
