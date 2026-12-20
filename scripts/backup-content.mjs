// content.json 快照备份：本地和 R2 各存一份带时间戳的副本
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const CONTENT = path.join(root, 'public', 'data', 'content.json')
const BACKUP_DIR = path.resolve(root, '..', 'blovy.art.backups', 'content.json')

const BUCKET = (() => {
  const toml = path.join(root, 'wrangler.toml')
  if (!fs.existsSync(toml)) throw new Error('找不到 wrangler.toml，无法获取 R2 bucket 名')
  const m = fs.readFileSync(toml, 'utf8').match(/bucket_name\s*=\s*"([^"]+)"/)
  if (!m) throw new Error('wrangler.toml 未配置 bucket_name')
  return m[1]
})()

const pad = (n) => String(n).padStart(2, '0')
const now = new Date()
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`
const backupName = `content-${stamp}.json`
const localBackup = path.join(BACKUP_DIR, backupName)

function resolveWrangler() {
  const pkg = path.join(root, 'node_modules', 'wrangler', 'package.json')
  if (fs.existsSync(pkg)) {
    try {
      const bin = JSON.parse(fs.readFileSync(pkg, 'utf8')).bin
      const rel = typeof bin === 'string' ? bin : bin.wrangler
      if (rel) {
        const jsEntry = path.join(root, 'node_modules', 'wrangler', rel)
        if (fs.existsSync(jsEntry)) return { exec: process.execPath, argsPrefix: [jsEntry], shell: false }
      }
    } catch {}
  }
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  return { exec: npx, argsPrefix: ['wrangler'], shell: true }
}

async function main() {
  if (!fs.existsSync(CONTENT)) throw new Error('找不到 public/data/content.json')

  fs.mkdirSync(BACKUP_DIR, { recursive: true })
  fs.copyFileSync(CONTENT, localBackup)
  console.log(`本地备份: ${localBackup}`)

  const WR = resolveWrangler()
  const SHELL = WR.shell || false
  const q = (s) => (SHELL && /[ ()&|<>^"%]/.test(s)) ? '"' + s + '"' : s
  try {
    execFileSync(WR.exec, [...WR.argsPrefix, '--version'], { stdio: 'ignore', shell: SHELL })
  } catch {
    throw new Error('未检测到可用的 wrangler，无法上传备份到 R2')
  }
  const cmd = [...WR.argsPrefix, 'r2', 'object', 'put', '--remote', q(`${BUCKET}/config/${backupName}`), '--file', q(localBackup)]
  try {
    execFileSync(WR.exec, cmd, { stdio: 'inherit', shell: SHELL })
  } catch {
    throw new Error('R2 上传失败，本地备份已生成。若登录态过期，重新 wrangler login 或设 CLOUDFLARE_API_TOKEN')
  }
  console.log(`R2 备份: ${BUCKET}/config/${backupName}`)
}

main().catch((e) => {
  console.error(`\n❌ 备份失败：${e.message}`)
  process.exit(1)
})
