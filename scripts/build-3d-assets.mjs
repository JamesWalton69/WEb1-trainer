#!/usr/bin/env node
/**
 * build-3d-assets.mjs
 *
 * End-to-end Blender + @gltf-transform 3D asset pipeline:
 *   1. Ensures untouched backup `assets_raw/human_athlete_hq.glb` exists.
 *   2. Copies Three.js self-hosted Draco decoder into `public/draco/`.
 *   3. Runs `scripts/blender_process_athlete.py` (cleans, bakes 80k->30k normal map,
 *      rebuilds L/R-corrected Mixamo rig, heat-weights, saves .blend & pre-Draco GLB).
 *   4. Runs `gltf-transform optimize --compress draco` -> `public/models/human_athlete.glb`.
 *   5. Runs `scripts/blender_generate_animations.py` -> exports 44 animation GLBs.
 *   6. Strips redundant `scale` / non-Hips `translation` tracks and quantizes
 *      every animation GLB with `@gltf-transform` for sub-25 KB per-clip loads.
 *
 * Usage:
 *   node scripts/build-3d-assets.mjs           # full pipeline
 *   node scripts/build-3d-assets.mjs --anims   # animations + prune only
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, copyFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BLENDER_CANDIDATES = [
  process.env.BLENDER_BIN,
  'C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe',
  'blender',
].filter(Boolean);

function findBlender() {
  for (const cand of BLENDER_CANDIDATES) {
    if (cand.includes('\\') || cand.includes('/')) {
      if (existsSync(cand)) return cand;
    } else {
      try {
        execFileSync(cand, ['--version'], { stdio: 'ignore' });
        return cand;
      } catch { /* next */ }
    }
  }
  throw new Error('Blender CLI not found. Set BLENDER_BIN or install Blender 5.3.');
}

async function loadGltfTransform() {
  const npmRoot = join(process.env.APPDATA || '', 'npm', 'node_modules', '@gltf-transform');
  const corePath = existsSync(join(npmRoot, 'core', 'dist', 'index.js'))
    ? join(npmRoot, 'core', 'dist', 'index.js')
    : null;
  const fnPath = existsSync(join(npmRoot, 'functions', 'dist', 'index.js'))
    ? join(npmRoot, 'functions', 'dist', 'index.js')
    : join(npmRoot, 'cli', 'node_modules', '@gltf-transform', 'functions', 'dist', 'index.js');

  if (!corePath || !existsSync(corePath)) {
    return null;
  }
  const core = await import(pathToFileURL(corePath).href);
  const fns = existsSync(fnPath) ? await import(pathToFileURL(fnPath).href) : null;
  return { core, fns };
}

function copyDracoDecoder() {
  const srcDir = join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf');
  const dstDir = join(ROOT, 'public', 'draco');
  mkdirSync(dstDir, { recursive: true });
  for (const f of readdirSync(srcDir)) {
    copyFileSync(join(srcDir, f), join(dstDir, f));
  }
  console.log('[draco] Copied self-hosted Draco decoder files to public/draco/');
}

async function optimizeAnimations() {
  const animDir = join(ROOT, 'public', 'models', 'anims');
  const gt = await loadGltfTransform();
  if (!gt || !gt.core || !gt.fns) {
    console.warn('[anims] @gltf-transform JS modules not found; keeping raw Blender GLBs.');
    return;
  }

  const { NodeIO } = gt.core;
  const { prune, dedup, quantize } = gt.fns;
  const io = new NodeIO();

  const files = readdirSync(animDir).filter((f) => f.endsWith('.glb'));
  let totalBytes = 0;

  for (const file of files) {
    const full = join(animDir, file);
    const doc = await io.read(full);

    // Strip `scale` channels on all bones and `translation` channels on every bone except `Hips`
    for (const anim of doc.getRoot().listAnimations()) {
      for (const ch of [...anim.listChannels()]) {
        const target = ch.getTargetNode();
        const path = ch.getTargetPath();
        const tname = target ? target.getName() : '';
        if (path === 'scale' || (path === 'translation' && tname !== 'Hips')) {
          ch.dispose();
        }
      }
    }

    await doc.transform(dedup(), prune(), quantize());
    await io.write(full, doc);
    totalBytes += statSync(full).size;
  }

  console.log(`[anims] Pruned & quantized ${files.length} animation GLBs -> ${(totalBytes / 1024).toFixed(1)} KB total`);
}

async function main() {
  const animsOnly = process.argv.includes('--anims');
  const blender = findBlender();

  const hqPath = join(ROOT, 'assets_raw', 'human_athlete_hq.glb');
  if (!existsSync(hqPath)) {
    throw new Error(`Missing master backup: ${hqPath}`);
  }

  copyDracoDecoder();

  if (!animsOnly) {
    console.log('[1/4] Processing high-poly athlete in Blender...');
    execFileSync(blender, ['--background', '--python', join(ROOT, 'scripts', 'blender_process_athlete.py')], {
      stdio: 'inherit',
    });

    console.log('[2/4] Optimizing & Draco-compressing public/models/human_athlete.glb...');
    const gltfTransformCmd = process.platform === 'win32' ? 'gltf-transform.cmd' : 'gltf-transform';
    execFileSync(
      gltfTransformCmd,
      [
        'optimize',
        join(ROOT, 'assets_raw', 'human_athlete_pre_draco.glb'),
        join(ROOT, 'public', 'models', 'human_athlete.glb'),
        '--compress', 'draco',
        '--flatten', 'false',
        '--join', 'false',
        '--palette', 'false',
        '--texture-compress', 'webp',
      ],
      { stdio: 'inherit', shell: process.platform === 'win32' },
    );
  }

  console.log('[3/4] Baking 44 skeletal exercise clips in Blender...');
  execFileSync(blender, ['--background', '--python', join(ROOT, 'scripts', 'blender_generate_animations.py')], {
    stdio: 'inherit',
  });

  console.log('[4/4] Pruning & quantizing animation GLBs with @gltf-transform...');
  await optimizeAnimations();

  const athleteKb = (statSync(join(ROOT, 'public', 'models', 'human_athlete.glb')).size / 1024).toFixed(1);
  console.log(`Done! Athlete GLB: ${athleteKb} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
