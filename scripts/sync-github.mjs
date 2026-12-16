#!/usr/bin/env node
/**
 * 重新生成 assets/js/data.js —— 站点上所有 GitHub 数字的唯一来源。
 *
 * 用法（PowerShell）：
 *   $env:GITHUB_TOKEN = (gh auth token)
 *   node scripts/sync-github.mjs
 *
 * 只用公开数据：用户资料、公开仓库、PR 搜索、近一年贡献日历。
 * 没有 token 也能跑，但 GraphQL 日历会失败，脚本会保留旧数据并报错退出。
 */
import { writeFile, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(ROOT, 'assets/js/data.js')
const LOGIN = 'T34-active'
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN
const HEADERS = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 't34-active-homepage',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
}

const FEATURED = [
  'barbell-financial-console',
  'admin-template',
  'java-for-frontend-devs',
  'stDesign',
  'seckill-mall',
]

async function api(path) {
  const res = await fetch(`https://api.github.com${path}`, { headers: HEADERS })
  if (!res.ok) throw new Error(`${res.status} ${path}: ${await res.text()}`)
  return res.json()
}

async function graphql(query) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  })
  const json = await res.json()
  if (json.errors) throw new Error(JSON.stringify(json.errors))
  return json.data
}

async function prCount(q) {
  const data = await api(`/search/issues?per_page=1&q=${encodeURIComponent(q)}`)
  return data.total_count
}

const old = await readFile(OUT, 'utf8').catch(() => '')
const fallback = old.match(/window\.SITE_DATA\s*=\s*([\s\S]*?);\s*$/)?.[1]

try {
  const [user, repos, calendar] = await Promise.all([
    api(`/users/${LOGIN}`),
    api(`/users/${LOGIN}/repos?per_page=100&type=owner&sort=pushed`),
    graphql(`{ user(login: "${LOGIN}") { contributionsCollection { contributionCalendar {
      totalContributions
      weeks { contributionDays { date contributionCount } }
    } } } }`).then((d) => d.user.contributionsCollection.contributionCalendar),
  ])

  const [mdnPrs, mdnMerged] = await Promise.all([
    prCount(`author:${LOGIN} is:pr repo:mdn/translated-content`),
    prCount(`author:${LOGIN} is:pr is:merged repo:mdn/translated-content`),
  ])

  const days = calendar.weeks.flatMap((w) => w.contributionDays)
  const byName = new Map(repos.map((r) => [r.name, r]))
  const featured = FEATURED.map((name) => byName.get(name)).filter(Boolean)

  const data = {
    generatedAt: new Date().toISOString(),
    login: LOGIN,
    user: {
      name: user.name || '720',
      followers: user.followers,
      publicRepos: user.public_repos,
      createdAt: user.created_at.slice(0, 10),
    },
    prs: { mdn: mdnPrs, mdnMerged },
    contrib: {
      start: days[0].date,
      total: calendar.totalContributions,
      days: days.map((d) => d.contributionCount),
    },
    repos: featured.map((r) => ({
      name: r.name,
      description: r.description || '',
      url: r.html_url,
      demo: r.homepage || '',
      stars: r.stargazers_count,
      language: r.language || '',
      pushedAt: (r.pushed_at || '').slice(0, 10),
    })),
  }

  const body = `/* 由 scripts/sync-github.mjs 生成，最后更新 ${data.generatedAt}。请勿手改。 */\nwindow.SITE_DATA = ${JSON.stringify(data, null, 2)};\n`
  await writeFile(OUT, body, 'utf8')
  console.log(`ok · ${days.length} days · ${mdnMerged}/${mdnPrs} MDN PRs · ${featured.length} repos`)
} catch (err) {
  if (fallback) {
    console.error(`sync failed, keeping previous data.js: ${err.message}`)
    await writeFile(OUT, `/* 由 scripts/sync-github.mjs 生成；最近一次同步失败，保留旧数据。 */\nwindow.SITE_DATA = ${fallback.trim()};\n`, 'utf8')
  }
  console.error(err)
  process.exitCode = 1
}
