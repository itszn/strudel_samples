#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os, sys, time, json, re, typing as t, argparse
import requests
from urllib.parse import quote, urlparse
from posixpath import basename, dirname

# search mode config (unchanged)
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
    'user-agent': 'strudel-json-indexer/0.8',
    **({'authorization': f'Bearer {TOKEN}'} if TOKEN else {})
}

RAW_RE_REFS   = re.compile(r'^/([^/]+)/([^/]+)/refs/heads/([^/]+)/(.+)$')
RAW_RE_SIMPLE = re.compile(r'^/([^/]+)/([^/]+)/([^/]+)/(.+)$')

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
        raise RuntimeError(f'github error {r.status_code}: {r.text[:300]}')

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
    return RAW_URL.format(owner=owner, repo=repo, branch=quote(branch, safe=''), path=quote(path, safe='/'))

def make_name(owner: str, repo: str, path: str) -> str:
    subdir = dirname(path)
    return f'{owner}/{repo}' if not subdir or subdir == '.' else f'{owner}/{repo}/{subdir}'

def make_non_github_name(u: str) -> str:
    p = urlparse(u)
    # dir path without filename; root -> domain only
    d = dirname(p.path.rstrip('/'))  # dirname('/a/b/file.json') -> '/a/b'; dirname('/file.json')->'/'
    if d in ('', '/'):
        return p.netloc
    return f'{p.netloc}{d}'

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
    out: dict[str, dict] = {}
    for e in arr:
        if not isinstance(e, dict):
            continue
        name = e.get('name'); url = e.get('url')
        if not (isinstance(name, str) and isinstance(url, str)):
            continue
        keep = {'url': url, 'name': name}
        if 'samples' in e: keep['samples'] = e['samples']
        if e.get('broken') is True: keep['broken'] = True  # preserve broken:true
        if e.get('builtin') is True: keep['builtin'] = True
        if e.get('_base'): keep['_base'] = e['_base']
        out[name] = keep
    return out

def parse_raw_url_any(u: str) -> t.Optional[tuple[str, str, str, str]]:
    p = urlparse(u)
    if p.scheme not in ('http', 'https') or p.netloc != 'raw.githubusercontent.com':
        return None
    m = RAW_RE_REFS.match(p.path)
    if m:
        return m.groups()  # owner, repo, branch, path
    m = RAW_RE_SIMPLE.match(p.path)
    if m:
        return m.groups()
    return None

def upsert_entry(owner: str, repo: str, path: str, branch: str,
                 existing: dict[str, dict], branch_cache: dict[str, str], base=None) -> None:
    default_branch = get_default_branch(owner, repo, branch_cache)
    url = build_raw_url(owner, repo, default_branch, path)
    name = make_name(owner, repo, path)

    status, text = gh_get_text(url)
    if status != 200:
        if name in existing:
            print(f'[preserve] fetch {status} for {url}', file=sys.stderr)
        else:
            print(f'[skip] fetch {status} for {url}', file=sys.stderr)
        return

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        if name in existing:
            print(f'[preserve] invalid json in {url}', file=sys.stderr)
        else:
            print(f'[skip] invalid json in {url}', file=sys.stderr)
        return

    if not isinstance(data, dict) or ('_base' not in data and not base):
        if name in existing:
            print(f'[preserve] missing `_base` in {url}', file=sys.stderr)
        else:
            print(f'[skip] missing `_base` in {url}', file=sys.stderr)
        return

    samples = extract_samples(data)
    broken_true = existing.get(name, {}).get('broken') is True
    entry = {'url': url, 'name': name, 'samples': samples}
    if base:
        entry['_base'] = base
    if broken_true:
        entry['broken'] = True
    existing[name] = entry

def upsert_generic_url(u: str, existing: dict[str, dict], base=None) -> None:
    # fetch as-is; validate json + _base; name = domain + dir path
    name = make_non_github_name(u)

    status, text = gh_get_text(u)
    if status != 200:
        if name in existing:
            print(f'[preserve] fetch {status} for {u}', file=sys.stderr)
        else:
            print(f'[skip] fetch {status} for {u}', file=sys.stderr)
        return

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        if name in existing:
            print(f'[preserve] invalid json in {u}', file=sys.stderr)
        else:
            print(f'[skip] invalid json in {u}', file=sys.stderr)
        return

    if not isinstance(data, dict) or ('_base' not in data and not base):
        if name in existing:
            print(f'[preserve] missing `_base` in {u}', file=sys.stderr)
        else:
            print(f'[skip] missing `_base` in {u}', file=sys.stderr)
        return

    samples = extract_samples(data)
    broken_true = existing.get(name, {}).get('broken') is True
    entry = {'url': u, 'name': name, 'samples': samples}
    if base:
        entry['_base'] = base
    if broken_true:
        entry['broken'] = True
    existing[name] = entry

def write_final(existing: dict[str, dict], out_path: str) -> None:
    final_arr = sorted(existing.values(), key=lambda x: x['name'])
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(final_arr, f, ensure_ascii=False, indent=2)

def run_search_mode(out_path: str) -> int:
    existing = load_existing(out_path)
    print(f'loaded {len(existing)} existing entries', file=sys.stderr)

    repos = search_repos_seed()
    if not repos:
        print('no repos from search; writing existing as-is.', file=sys.stderr)
        write_final(existing, out_path)
        return 0

    branch_cache: dict[str, str] = {}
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
            continue

        for path in paths:
            if basename(path) != 'strudel.json':
                continue
            upsert_entry(owner, repo, path, branch, existing, branch_cache)

    write_final(existing, out_path)
    print(f'final: {len(existing)} entries', file=sys.stderr)
    return 0

def run_single_url_mode(url: str, out_path: str, base=None) -> int:
    existing = load_existing(out_path)
    print(f'loaded {len(existing)} existing entries', file=sys.stderr)

    parsed = parse_raw_url_any(url)
    if parsed:
        owner, repo, branch, path = parsed
        # no filename restriction in url mode
        branch_cache: dict[str, str] = {}
        upsert_entry(owner, repo, path, branch, existing, branch_cache, base=base)
    else:
        # non-github arbitrary json url
        upsert_generic_url(url, existing, base=base)

    write_final(existing, out_path)
    print(f'final: {len(existing)} entries', file=sys.stderr)
    return 0

def main() -> int:
    ap = argparse.ArgumentParser(description='index strudel.json files across github or upsert a single url')
    ap.add_argument('--url', help='a specific json url. if github raw, normalized to default branch; otherwise used as-is')
    ap.add_argument('--base', help='a base url for the json data in the provided url')
    ap.add_argument('--out', default=OUTFILE, help=f'output index file (default: {OUTFILE})')
    args = ap.parse_args()

    if args.url:
        return run_single_url_mode(args.url.strip(), args.out, base=args.base)
    return run_search_mode(args.out)

if __name__ == '__main__':
    raise SystemExit(main())

