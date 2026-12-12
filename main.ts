// Build entry point: copies the game and screenshots into the output
// directory and writes the dossier describing this entry. Uses only
// the Node standard library and writes identical bytes on every run.
import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

export function buildLanterndeepOutput(): void {
  const repoDir = dirname(fileURLToPath(import.meta.url));
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

  mkdirSync(outputDir, { recursive: true });
  copyDirectory(join(repoDir, 'game'), join(outputDir, 'game'));
  copyDirectory(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'));

  const dossier = buildDossier(repoDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

function copyDirectory(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir).sort();
  for (const entry of entries) {
    const sourcePath = join(sourceDir, entry);
    const targetPath = join(targetDir, entry);
    const stats = statSync(sourcePath);
    if (stats.isDirectory()) {
      copyDirectory(sourcePath, targetPath);
    } else if (stats.isFile()) {
      copyFileSync(sourcePath, targetPath);
    }
  }
}

buildLanterndeepOutput();
