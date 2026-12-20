'use strict';

// The browser never receives a GitHub credential. All writes start at a verified
// commit on coffee401/essays:main and go through a separate, temporary index.
const {execFile} = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const origin = 'https://github.com/coffee401/essays.git';
const actions = 'https://github.com/coffee401/essays/actions';
const hash = /^[a-f0-9]{40}$/;
const allowed = /^(?:_(?:essays|tashan)\/[a-z0-9-]+\.(?:html|md)|assets\/uploads\/(?:essays|tashan)\/[a-z0-9-]+\/[a-z0-9-]+\.(?:webp|png|gif|jpg|avif))$/;
const device = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i;
const stale = '文章版本已改变。请保留草稿，在 GitHub Desktop 核对并同步 main，然后重新打开最新文章。';
const ghProblem = '无法连接 GitHub。请检查网络，确认 GitHub CLI 已用 coffee401 登录。';
const env = {...process.env};
for (const key of Object.keys(env)) {
  if (/^(GIT_|GH_|GITHUB_TOKEN$)/i.test(key)) delete env[key];
}
Object.assign(env, {
  GH_PROMPT_DISABLED: '1', GH_HOST: 'github.com',
  GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', GIT_NO_REPLACE_OBJECTS: '1'
});

function run(command, args, problem, {input, index, timeout = 30000} = {}) {
  const options = {
    cwd: root, windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024,
    env: index ? {...env, GIT_INDEX_FILE: index} : env
  };
  return new Promise((resolve, reject) => {
    // Never return stderr, command arguments or authentication details to the UI.
    const child = execFile(command, args, options, (err, stdout) => {
      if (err) reject(new Error(err.code === 'ENOENT' ? '请先安装 ' + command + '，再重新打开书房。' : problem));
      else resolve(stdout.trimEnd());
    });
    child.stdin.on('error', () => reject(new Error(problem)));
    child.stdin.end(input);
  });
}
const git = (args, options) => run('git', args, '无法操作本地仓库。请在 GitHub Desktop 检查 essays 的状态。', options);
async function api(args) {
  try {
    return JSON.parse(await run('gh', ['api', '--hostname', 'github.com', ...args], ghProblem));
  } catch {
    throw new Error(ghProblem);
  }
}

async function remoteHead() {
  // Pin the owner's stable GitHub account ID as well as the public username.
  const query = '{viewer{login databaseId} repository(owner:"coffee401",name:"essays"){nameWithOwner viewerPermission defaultBranchRef{name target{oid}}}}';
  const {data} = await api(['graphql', '-f', 'query=' + query]);
  const repo = data?.repository;
  if (data?.viewer?.databaseId !== 347173340 || data.viewer.login !== 'coffee401' || repo?.nameWithOwner !== 'coffee401/essays' ||
      !['ADMIN', 'MAINTAIN', 'WRITE'].includes(repo.viewerPermission)) {
    throw Object.assign(new Error('请用 Coffee401 本人的 GitHub 账号登录，并确认对 essays 有写入权限。'),{statusCode:403});
  }
  const branch = repo.defaultBranchRef;
  if (branch?.name !== 'main' || !hash.test(branch?.target?.oid)) throw new Error('请检查 GitHub 上的 main 分支。');
  return branch.target.oid;
}

async function localHead() {
  const [info, branch, fetchUrl, pushUrl, changes] = await Promise.all([
    git(['rev-parse', '--show-toplevel', '--absolute-git-dir', '--verify', 'HEAD']),
    git(['branch', '--show-current']),
    git(['remote', 'get-url', '--all', 'origin']),
    git(['remote', 'get-url', '--push', '--all', 'origin']),
    git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none'])
  ]);
  const [top, dir, head] = info.split(/\r?\n/);
  if (path.relative(root, top) !== '' || branch !== 'main' || !hash.test(head) || fetchUrl !== origin || pushUrl !== origin) {
    throw new Error('请检查本机仓库和分支。书房只能发布到 coffee401/essays 的 main 分支。');
  }
  if (changes) throw new Error('本机 essays 有未提交的文件。请先在 GitHub Desktop 处理这些变动，再刷新书房。');
  const entries = await fs.readdir(dir);
  if (entries.some(x => /^(MERGE_HEAD|CHERRY_PICK_HEAD|REVERT_HEAD|BISECT_LOG|rebase-apply|rebase-merge|sequencer|index\.lock)$/.test(x))) {
    throw new Error('本地仓库正在处理其他操作，请完成后重试。');
  }
  return head;
}

async function status() {
  const head = await localHead();
  if (head !== await remoteHead()) throw new Error(stale);
  return {login: 'coffee401', head};
}

function checkPaths(keys) {
  if (!keys.length || new Set(keys).size !== keys.length) throw new Error('请检查文章和配图的文件清单。');
  for (const key of keys) {
    if (typeof key !== 'string' || !allowed.test(key) ||
        key.split('/').some(p => device.test(p)) || path.join(root, key).length > 245) {
      throw new Error('文章或配图文件名不规范，无法发布。');
    }
  }
}

async function checkFiles(keys, remove) {
  // Include the mode and index flags to reject submodules, symbolic links and
  // paths hidden by skip-worktree/assume-unchanged. Also check ignored files.
  const list = await git(['ls-files', '-v', '-s', '-z', '--', '_essays', '_tashan', 'assets/uploads']);
  const tracked = new Map(list.split('\0').filter(Boolean).map(line => {
    const tab = line.indexOf('\t');
    return [line.slice(tab + 1), line.slice(0, tab)];
  }));
  for (const key of keys) {
    const expected = tracked.has(key);
    if (expected && !/^H 100644 [a-f0-9]{40} 0$/.test(tracked.get(key))) throw new Error('目标文件不是普通文稿或图片。');
    if (!expected && remove.includes(key)) throw new Error(stale);
    let file = root;
    const parts = key.split('/');
    for (const part of parts) {
      file = path.join(file, part);
      let stat;
      try { stat = await fs.lstat(file); }
      catch (e) {
        if (e.code === 'ENOENT' && !expected) break;
        throw new Error('本机文件缺失或暂时无法访问，请检查后重试。');
      }
      const last = file === path.join(root, key);
      if (stat.isSymbolicLink() || (last ? !expected || !stat.isFile() : !stat.isDirectory())) {
        throw new Error('目标位置含链接或已有其他文件，已停止发布。');
      }
    }
  }
}

async function prepare(base, files, remove, message) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'essays-index-'));
  const index = path.join(dir, 'index');
  try {
    await git(['read-tree', base], {index});
    const changes = remove.map(name => '0 ' + '0'.repeat(40) + '\t' + name);
    for (const [name, input] of Object.entries(files)) {
      const blob = await git(['hash-object', '-w', '--stdin'], {input});
      changes.push('100644 ' + blob + '\t' + name);
    }
    await git(['update-index', '--index-info'], {index, input: changes.join('\n') + '\n'});
    const tree = await git(['write-tree'], {index});
    if (tree === await git(['rev-parse', base + '^{tree}'])) throw new Error('内容没有变化，无需重复发布。');
    const sha = await git(['commit-tree', tree, '-p', base, '-F', '-'], {input: message.trim() + '\n'});
    if (!hash.test(sha)) throw new Error('没有生成有效的提交。');
    return sha;
  } finally {
    await fs.rm(index, {force: true});
    await fs.rm(index + '.lock', {force: true});
    await fs.rmdir(dir);
  }
}

let publishing = false;
async function publish({base, files = {}, remove = [], message}) {
  if (publishing) throw new Error('上一份稿件还在发布中，请稍候。');
  if (typeof base !== 'string' || !hash.test(base) || !Array.isArray(remove) ||
      typeof message !== 'string' || !message.trim() || message.length > 1024 || !files ||
      typeof files !== 'object' || Array.isArray(files) || !Object.values(files).every(Buffer.isBuffer)) {
    throw new Error('发布信息不完整，请重新检查稿件。');
  }
  const keys = [...Object.keys(files), ...remove];
  checkPaths(keys);
  publishing = true;
  try {
    if ((await status()).head !== base) throw new Error(stale);
    await checkFiles(keys, remove);
    const sha = await prepare(base, files, remove, message);
    if (await localHead() !== base) throw new Error(stale);
    try {
      await git(['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential',
        '-c', 'remote.origin.mirror=false', 'push', '--no-follow-tags', '--no-recurse-submodules',
        'origin', sha + ':refs/heads/main'], {timeout: 150000});
    } catch {
      // A connection may break after the server has accepted the push.
      const latest = await remoteHead().catch(() => null);
      if (!latest) throw new Error('连接中断，请先在 GitHub 核实是否已收到提交，再决定是否重试。');
      if (latest !== sha) throw new Error(latest === base ? '推送未成功，请检查网络或仓库权限后重试。' : stale);
    }
    try {
      if (await localHead() !== base) throw new Error(stale);
      await git(['merge', '--ff-only', '--no-autostash', '--no-overwrite-ignore', '--no-edit', sha]);
      return {sha};
    } catch {
      return {sha, warning: 'GitHub 已收到稿件，本机没有完成同步。请到 GitHub Desktop 同步 main，不要重复提交。'};
    }
  } finally {
    publishing = false;
  }
}

async function progress(sha) {
  if (typeof sha !== 'string' || !hash.test(sha)) throw new Error('无效的提交编号。');
  const {workflow_runs: runs} = await api(['repos/coffee401/essays/actions/runs?head_sha=' + sha]);
  const run = runs?.find(r => r.head_sha === sha && r.head_branch === 'main' &&
    (r.path === 'dynamic/pages/pages-build-deployment' || r.name === 'pages build and deployment'));
  const url = Number.isSafeInteger(run?.id) ? actions + '/runs/' + run.id : actions;
  if (run?.status !== 'completed') return {status: 'pending', url};
  return {status: run.conclusion === 'success' ? 'success' : 'failure', url};
}

module.exports = {status, publish, progress};
