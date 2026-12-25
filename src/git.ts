/**
 * Live GitHub data, straight from the public API. Visitors get a limited number
 * of requests an hour, so results are cached for ten minutes and the snapshot
 * stands in when GitHub says no.
 */
import { createSignal, onMount } from 'solid-js'
import snapshot from './git-snapshot.json'

const USER = 'LilaccFlowerr'
const KEY = 'git-v1'

export type Git = typeof snapshot & { live: boolean }

const get = async (path: string) => {
  const response = await fetch(`https://api.github.com/${path}`)
  if (!response.ok) throw new Error(`GitHub ${response.status}`)
  return response.json()
}

const load = async (): Promise<Git> => {
  const [user, search] = await Promise.all([
    get(`users/${USER}`),
    get(`search/commits?q=author:${USER}&sort=author-date&order=desc&per_page=100`),
  ])
  return {
    live: true,
    profile: { avatar: user.avatar_url, followers: user.followers, repos: user.public_repos },
    total: search.total_count,
    commits: search.items.map((item: any) => ({
      repo: item.repository.full_name,
      message: item.commit.message.split('\n')[0],
      date: item.commit.author.date,
      sha: item.sha.slice(0, 7),
      url: item.html_url,
    })),
  }
}

export const createGit = () => {
  const [git, setGit] = createSignal<Git>({ ...snapshot, live: false })
  onMount(async () => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
      if (saved && Date.now() - saved.at < 600_000) return setGit(saved.git)
      const fresh = await load()
      setGit(fresh)
      sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), git: fresh }))
    } catch {
      // Offline or rate limited: the snapshot stays.
    }
  })
  return git
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000], ['month', 2_592_000], ['day', 86_400], ['hour', 3600], ['minute', 60],
]

export const ago = (date: string) => {
  const seconds = (Date.now() - new Date(date).getTime()) / 1000
  const [unit, size] = UNITS.find(([, size]) => seconds >= size) ?? ['minute', 60]
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-Math.floor(seconds / size), unit)
}
