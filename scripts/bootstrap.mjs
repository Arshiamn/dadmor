/**
 * Bootstrap for the dadmor site.
 *
 * Roxana runs exactly two commands, `git pull` and `npm run dev`, so
 * everything a fresh or updated checkout needs happens here,
 * automatically, before Vite starts (package.json wires this file as
 * the `predev` hook):
 *
 * 1. Dependencies: installed only when node_modules is missing or
 *    its lock-file hash stamp no longer matches package-lock.json.
 *    A plain `npm install` reconciles the tree, so an update that
 *    only adds a package (e.g. @tailwindcss/vite) downloads just the
 *    delta instead of the whole tree. When everything is in sync
 *    this is a hash comparison and costs nothing.
 * 2. Assets: the binary files are restored from the base64 copies
 *    in assets-b64/ (see scripts/restore-assets.mjs), so a fresh
 *    clone needs no network for them.
 */
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { ensureAssets } from './restore-assets.mjs'

const root = process.cwd()

// ---------------------------------------------------------- dependencies

function lockHash() {
  try {
    return crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(root, 'package-lock.json')))
      .digest('hex')
  } catch {
    return 'no-lock'
  }
}

function dependenciesReady() {
  const stamp = path.join(root, 'node_modules', '.dadmor-lock-hash')
  if (!fs.existsSync(path.join(root, 'node_modules', 'vite'))) return false
  try {
    return fs.readFileSync(stamp, 'utf8').trim() === lockHash()
  } catch {
    return false
  }
}

/**
 * Locate npm's own CLI script. Since the CVE-2024-27980 fix (Node
 * 20.12+), spawning the Windows `npm.cmd` shim without a shell throws
 * EINVAL. The CLI sits next to the Node binary in standard installs
 * (and in nvm-windows); some POSIX installs keep npm in its own tree,
 * where the `npm` command on PATH is a symlink straight at npm-cli.js.
 * Returns null when neither location pans out.
 */
function findNpmCli() {
  const nodeDir = path.dirname(process.execPath)
  const candidates =
    process.platform === 'win32'
      ? [path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js')]
      : [
          path.join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
          path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
        ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  if (process.platform !== 'win32') {
    for (const dir of (process.env.PATH || '').split(path.delimiter)) {
      try {
        const real = fs.realpathSync(path.join(dir, 'npm'))
        if (real.endsWith('npm-cli.js') && fs.existsSync(real)) return real
      } catch {
        /* no npm command in this PATH entry */
      }
    }
  }
  return null
}

/**
 * Run npm through the current Node binary and npm-cli.js: node is an
 * .exe on Windows, so no shell and no .cmd shim are involved, and the
 * behaviour is identical on every platform. Only when the CLI cannot
 * be located does this fall back to the `npm` command, through the
 * shell on Windows (where cmd.exe resolves npm.cmd).
 */
function runNpm(args) {
  const npmCli = findNpmCli()
  if (npmCli) {
    execFileSync(process.execPath, [npmCli, ...args], { cwd: root, stdio: 'inherit' })
    return
  }
  execFileSync('npm', args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
}

function ensureDependencies() {
  if (dependenciesReady()) return
  console.log(
    fs.existsSync(path.join(root, 'node_modules'))
      ? 'Bootstrap: dependencies changed, updating node_modules...'
      : 'Bootstrap: first run, installing dependencies...',
  )
  runNpm(['install', '--no-audit', '--no-fund', '--prefer-offline'])
  fs.writeFileSync(path.join(root, 'node_modules', '.dadmor-lock-hash'), lockHash())
  console.log('Bootstrap: dependencies ready.')
}

// ----------------------------------------------------------------- main

try {
  ensureDependencies()
  ensureAssets()
  console.log('Bootstrap: done, starting the site.')
} catch (err) {
  console.error(`Bootstrap failed: ${err.message}`)
  process.exit(1)
}
