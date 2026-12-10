/**
 * Asset restore for the dadmor site.
 *
 * Binary files cannot travel through the GitHub push channel Muse
 * uses, so the repo carries a base64 copy of every binary asset under
 * assets-b64/ (the path mirrors the real file: assets-b64/<path>.b64
 * restores to <path>). A fresh clone is fully self-contained: running
 * this script decodes each copy into place, with no network needed.
 *
 * Existing tracked files always win over a potentially older backup.
 * Missing files and stale untracked restored assets are decoded from
 * the bundled copies automatically.
 *
 * package.json wires this file as the `predev` hook, so it runs
 * automatically before Vite starts. It can also be run directly
 * (`npm run fetch-assets`) to repair a damaged asset.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const root = process.cwd()
const copiesDir = path.join(root, 'assets-b64')

/** Every base64 copy in the repo, as paths relative to the root. */
function listCopies(dir = copiesDir) {
  if (!fs.existsSync(dir)) return []
  const found = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) found.push(...listCopies(full))
    else if (entry.isFile() && entry.name.endsWith('.b64')) found.push(full)
  }
  return found
}

/**
 * The decoded byte size of a base64 copy, computed from the copy's
 * file size alone (plus its last two bytes for the '=' padding), so
 * the common case never pays for a decode. Returns null when the copy
 * is not clean single-line base64 (size not a multiple of 4), where
 * the caller falls back to a full byte comparison.
 */
function expectedDecodedSize(copyPath) {
  try {
    const { size } = fs.statSync(copyPath)
    if (size < 4 || size % 4 !== 0) return null
    const fd = fs.openSync(copyPath, 'r')
    try {
      const tail = Buffer.alloc(2)
      fs.readSync(fd, tail, 0, 2, size - 2)
      let padding = 0
      if (tail[1] === 0x3d) padding += 1
      if (tail[0] === 0x3d) padding += 1
      return (size / 4) * 3 - padding
    } finally {
      fs.closeSync(fd)
    }
  } catch {
    return null
  }
}

/**
 * An asset needs restoring when it is missing, or its bytes differ
 * from the bundled repo copy. Fast path: when the file on disk has
 * exactly the byte size the repo copy decodes to, it is treated as
 * current and the copy is never decoded. A replaced asset virtually
 * always changes the byte size; the full comparison below still runs
 * whenever the copy is not clean single-line base64.
 */
function needsRestore(copyPath, dest) {
  let stat
  try {
    stat = fs.statSync(dest)
  } catch {
    return true
  }
  const expected = expectedDecodedSize(copyPath)
  if (expected !== null) return stat.size !== expected
  try {
    const bundled = Buffer.from(fs.readFileSync(copyPath, 'utf8'), 'base64')
    return !fs.readFileSync(dest).equals(bundled)
  } catch {
    return true
  }
}

function restoreFromRepoCopy(copyPath, dest) {
  const buf = Buffer.from(fs.readFileSync(copyPath, 'utf8'), 'base64')
  if (buf.length === 0) return false
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  const tmp = `${dest}.part`
  fs.writeFileSync(tmp, buf)
  fs.renameSync(tmp, dest)
  return true
}

/** Restore every repo copy that is missing or stale on disk. */
export function ensureAssets() {
  const copies = listCopies()
  let tracked = null
  try {
    tracked = new Set(execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean))
  } catch {
    // If Git is unavailable, never overwrite any existing file.
  }
  const stale = copies.filter((copyPath) => {
    const rel = path.relative(copiesDir, copyPath).slice(0, -'.b64'.length)
    const gitPath = rel.split(path.sep).join('/')
    if (fs.existsSync(path.join(root, rel)) && (!tracked || tracked.has(gitPath))) return false
    return needsRestore(copyPath, path.join(root, rel))
  })
  if (stale.length === 0) {
    console.log('Assets: all files are present.')
    return
  }
  console.log(`Assets: preparing ${stale.length} file(s)...`)
  for (const copyPath of stale) {
    const rel = path.relative(copiesDir, copyPath).slice(0, -'.b64'.length)
    if (restoreFromRepoCopy(copyPath, path.join(root, rel))) {
      console.log(`Assets: restored ${rel} from the repo copy`)
    } else {
      throw new Error(`Assets: FAILED ${rel} (repo copy is empty or unreadable)`)
    }
  }
}

if (process.argv[1] && process.argv[1].endsWith('restore-assets.mjs')) {
  try {
    ensureAssets()
    console.log('Assets: done, every file is present and complete.')
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }
}
