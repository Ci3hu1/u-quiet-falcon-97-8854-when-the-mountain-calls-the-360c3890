// When the Mountain Calls — the hand-in program.
//
// Node 22+, standard library only, nothing installed before it runs. It
// stages the entry in the output directory the grader hands it
// (MAKEFUN_OUTPUT_DIR, falling back to /output), then asks make.fun's game
// library to describe that staged entry as a dossier.
//
// The staging is deliberately plain: copy the two hand-in trees, game/ and
// screenshots/, file for file, in sorted order, refusing symlinks and
// special files. Two runs over the same commit therefore stage identical
// trees, and the dossier built from them is the one the gate rebuilds.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

// The dossier caps the bounty's gate hands to buildDossier, written here as
// arithmetic so each value shows where it comes from.
const DOSSIER_CAPS = {
  game_path_max_bytes: 1000,
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
};

function abort(reason: string): never {
  throw new Error(`mountain-calls hand-in: ${reason}`);
}

// The repository root is the directory holding this file, whatever the
// working directory happens to be when the grader runs it.
function repositoryRoot(): string {
  return resolve(import.meta.dirname);
}

function outputDirectory(): string {
  const requested = process.env.MAKEFUN_OUTPUT_DIR?.trim();
  const target = resolve(requested !== undefined && requested !== '' ? requested : '/output');
  if (target === repositoryRoot() || target === sep) {
    abort('refusing an output directory that would erase the repository or the filesystem root');
  }
  return target;
}

// Copy one tree, entries in code-unit order, counting every file staged.
function stageTree(from: string, into: string, staged: string[]): void {
  const entries = readdirSync(from, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const source = join(from, entry.name);
    const destination = join(into, entry.name);
    if (entry.isSymbolicLink()) {
      abort(`refusing a symlink in the hand-in: ${source}`);
    }
    if (entry.isDirectory()) {
      mkdirSync(destination, { recursive: true });
      stageTree(source, destination, staged);
    } else if (entry.isFile()) {
      copyFileSync(source, destination);
      staged.push(destination);
    } else {
      abort(`refusing a special file in the hand-in: ${source}`);
    }
  }
}

function handIn(): void {
  const root = repositoryRoot();
  const out = outputDirectory();

  for (const needed of ['game', 'screenshots']) {
    const dir = join(root, needed);
    if (!existsSync(dir) || !statSync(dir).isDirectory()) {
      abort(`expected a ${needed}/ directory beside main.ts`);
    }
  }
  const page = join(root, 'game', 'index.html');
  if (!existsSync(page) || !statSync(page).isFile()) {
    abort('expected game/index.html, the page the browser opens');
  }

  // Clear what an earlier run left inside the output directory, entry by
  // entry, and never remove the directory itself: the grader mounts it
  // root-owned and runs this program as an unprivileged user that cannot
  // remove it, while it can write inside it. No chmod anywhere here, for
  // the same reason.
  mkdirSync(out, { recursive: true });
  for (const leftover of readdirSync(out, { withFileTypes: true })) {
    rmSync(join(out, leftover.name), { recursive: true, force: true });
  }
  mkdirSync(join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });

  const staged: string[] = [];
  stageTree(join(root, 'game'), join(out, 'game'), staged);
  stageTree(join(root, 'screenshots'), join(out, 'screenshots'), staged);

  const dossier = buildDossier(out, DOSSIER_CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);

  console.log(`staged ${staged.length} files into ${out}; dossier.json is ${dossier.length} bytes`);
}

handIn();
