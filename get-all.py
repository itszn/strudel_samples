#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os, sys, time, json, re, typing as t
import requests
from urllib.parse import quote
from posixpath import basename, dirname

# exact filename; ui-globs are not supported in v3
SEARCH_QUERIES = [
    'filename:"strudel.json"',
    'filename:strudel.json',
]

SEARCH_URL = 'https://api.github.com/search/code'
REPO_URL   = 'https://api.github.com/repos/{owner}/{repo}'
TREE_URL   = 'https://api.github.com/repos/{owner}/{repo}/git/trees/{ref}'
RAW_URL    = 'https://raw.githubusercontent.com/{owner}/{repo}/refs/heads/{branch}/{path}'
OUTFILE    = 'strudel_index.json'

TOKEN = (os.getenv('GITHUB_TOKEN') or os.getenv('GH_TOKEN') or '').strip()
HEADERS = {
    'accept': 'application/vnd.github+json',
    'user-agent': 'strudel-json-indexer/0.5',
    **({'authorization': f'Bearer {TOKEN}'} if TOKEN else {})
}

RAW_RE = re.compile(
    r'^https://raw\.githubusercontent\.com/(?P<owner>[^/]+)/(?P<repo>[^/]+)/refs/heads/(?P<branch>[^/]+)/(?P<path>.+)$'
)

def _sleep_until(reset_epoch: t.Optional[str], floor: int = 5) -> None:
    now = time.time()
    try:
        reset = float(reset_epoch) if reset_epoch else now + floor
    except Exception:
        reset = now + floor
    delay = max(floor, int(reset - now) + 1)
    print(f'ratelimited; sleeping {delay}s…', file=sys.stderr)
    time.sleep(delay)

def gh_get_json(url: str, params: dict | None = None) -> dict:
    backoff = 1
    while True:
        r = requests.get(url, headers=HEADERS, params=params, timeout=30)
        if r.status_code == 200:
            return r.json()
        if r.status_code in (403, 429):
            if r.headers.get('X-RateLimit-Remaining') == '0':
                _sleep_until(r.headers.get('X-RateLimit-Reset'))
            else:
                time.sleep(min(60, backoff)); backoff = min(60, backoff * 2)
            continue
        if r.status_code == 422:
            raise RuntimeError(f'bad query: {r.text[:200]}')
        raise RuntimeError(f'github error {r.status_code}: {r.status_code} {r.text[:300]}')

def gh_get_text(url: str) -> t.Tuple[int, str]:
    r = requests.get(url, headers={'user-agent': HEADERS['user-agent']}, timeout=30)
    return r.status_code, r.text

def search_all_items(q: str) -> list[dict]:
    items: list[dict] = []
    for page in range(1, 11):  # 1k cap
        data = gh_get_json(SEARCH_URL, params={'q': q, 'per_page': 100, 'page': page})
        batch = data.get('items', [])
        if not batch:
            break
        items.extend(batch)
        if len(batch) < 100:
            break
    return [it for it in items if basename(it.get('path', '')) == 'strudel.json']

def search_repos_seed() -> list[tuple[str, str]]:
    seen: set[tuple[str, str]] = set()
    for q in SEARCH_QUERIES:
        print(f'searching: {q}', file=sys.stderr)
        for it in search_all_items(q):
            repo = it.get('repository') or {}
            owner = (repo.get('owner') or {}).get('login')
            name  = repo.get('name')
            if owner and name:
                seen.add((owner, name))
        if seen:
            break
    return sorted(seen)

def get_default_branch(owner: str, repo: str, cache: dict[str, str]) -> str:
    key = f'{owner}/{repo}'
    if key in cache:
        return cache[key]
    data = gh_get_json(REPO_URL.format(owner=owner, repo=repo))
    branch = data.get('default_branch') or 'main'
    cache[key] = branch
    return branch

def list_repo_strudel_paths(owner: str, repo: str, branch: str) -> list[str]:
    """
    enumerate all paths named exactly 'strudel.json' on default branch.
    prefer trees api; fall back to repo-scoped code search if truncated.
    """
    # trees api (recursive)
    tree = gh_get_json(TREE_URL.format(owner=owner, repo=repo, ref=quote(branch, safe='')) + '?recursive=1')
    paths: list[str] = []
    for n in tree.get('tree', []) or []:
        if n.get('type') == 'blob' and basename(n.get('path', '')) == 'strudel.json':
            paths.append(n['path'])
    if tree.get('truncated'):
        print(f'warning: tree truncated for {owner}/{repo}; falling back to search', file=sys.stderr)
        q = f'repo:{owner}/{repo} filename:"strudel.json"'
        items = search_all_items(q)
        paths = sorted({it.get('path') for it in items if it.get('path') and basename(it['path']) == 'strudel.json'})
    return sorted(paths)

def extract_samples(obj: dict) -> list[str]:
    return sorted(k for k in obj.keys() if isinstance(k, str) and not k.startswith('_'))

def build_raw_url(owner: str, repo: str, branch: str, path: str) -> str:
    return RAW_URL.format(
        owner=owner,
        repo=repo,
        branch=quote(branch, safe=''),
        path=quote(path, safe='/'),
    )

def make_name(owner: str, repo: str, path: str) -> str:
    subdir = dirname(path)
    return f'{owner}/{repo}' if not subdir or subdir == '.' else f'{owner}/{repo}/{subdir}'

def load_existing(path: str) -> dict[str, dict]:
    if not os.path.exists(path):
        return {}
    try:
        with open(path, 'r', encoding='utf-8') as f:
            arr = json.load(f)
        if not isinstance(arr, list):
            return {}
    except Exception:
        return {}
    # index by name (owner/repo[/subdir]); keep last occurrence
    out: dict[str, dict] = {}
    for e in arr:
        if not isinstance(e, dict):
            continue
        name = e.get('name')
        url  = e.get('url')
        if not (isinstance(name, str) and isinstance(url, str)):
            continue
        out[name] = {'url': url, 'name': name, **({k: e[k] for k in ('samples',) if k in e})}
    return out

def parse_raw_url(url: str) -> t.Optional[tuple[str, str, str, str]]:
    m = RAW_RE.match(url)
    if not m:
        return None
    return m.group('owner'), m.group('repo'), m.group('branch'), m.group('path')

def main(out_path: str = OUTFILE) -> int:
    existing = load_existing(out_path)  # keyed by 'name'
    print(f'loaded {len(existing)} existing entries', file=sys.stderr)

    # seed repos via global search
    repos = search_repos_seed()
    if not repos:
        print('no repos from search; nothing to add. keeping existing as-is.', file=sys.stderr)
        # still write back normalized existing
        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump(sorted(existing.values(), key=lambda x: x['name']), f, ensure_ascii=False, indent=2)
        return 0

    branch_cache: dict[str, str] = {}
    updated: dict[str, dict] = dict(existing)  # start with existing; update/insert below

    for owner, repo in repos:
        full = f'{owner}/{repo}'
        try:
            branch = get_default_branch(owner, repo, branch_cache)
        except Exception as e:
            print(f'[skip] default branch for {full}: {e}', file=sys.stderr)
            continue

        try:
            paths = list_repo_strudel_paths(owner, repo, branch)
        except Exception as e:
            print(f'[skip] listing {full}@{branch}: {e}', file=sys.stderr)
            paths = []

        if not paths:
            continue

        for path in paths:
            if basename(path) != 'strudel.json':
                continue  # belt & suspenders

            url = build_raw_url(owner, repo, branch, path)
            name = make_name(owner, repo, path)

            # fetch + validate json; if fails *and* we already have an entry, preserve old
            status, text = gh_get_text(url)
            if status != 200:
                if name in updated:
                    print(f'[preserve] fetch {status} for {url}', file=sys.stderr)
                    continue
                else:
                    print(f'[skip] fetch {status} for {url}', file=sys.stderr)
                    continue

            try:
                data = json.loads(text)
            except json.JSONDecodeError:
                if name in updated:
                    print(f'[preserve] invalid json in {url}', file=sys.stderr)
                    continue
                else:
                    print(f'[skip] invalid json in {url}', file=sys.stderr)
                    continue

            if not isinstance(data, dict) or '_base' not in data:
                if name in updated:
                    print(f'[preserve] missing `_base` in {url}', file=sys.stderr)
                    continue
                else:
                    print(f'[skip] missing `_base` in {url}', file=sys.stderr)
                    continue

            samples = extract_samples(data)
            updated[name] = {'url': url, 'name': name, 'samples': samples}

    # write merged set, sorted for determinism
    final_arr = sorted(updated.values(), key=lambda x: x['name'])
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(final_arr, f, ensure_ascii=False, indent=2)

    print(f'final: {len(final_arr)} entries (was {len(existing)}, +{len(final_arr)-len(existing)})', file=sys.stderr)
    return 0

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) >= 2 else OUTFILE
    raise SystemExit(main(out))
