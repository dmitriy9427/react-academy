import { describe, expect, it } from 'vitest';
import {
  BISECT_GIT_PICKS,
  BISECT_HISTORY,
  GIT_OBJECTS,
  GIT_SCENARIOS,
  areasSteps,
  bisectState,
  emptyRepo,
  estimateSteps,
  isBad,
  layout,
  reachable,
  refsAt,
  run,
  runAll,
  scenarioFrames,
  statusXY,
  type GitScenario,
} from './git';

const last = (cmds: string[]) => runAll(cmds).at(-1)!.res;

describe('граф и команды (25/01)', () => {
  it('перемотка: метка main переезжает на D, нового коммита нет', () => {
    const res = last([...GIT_SCENARIOS.ff.setup, 'git merge feature']);
    expect(res.out).toEqual(['Updating B..D', 'Fast-forward']);
    expect(res.created).toEqual([]);
    expect(res.repo.branches.main).toBe('D');
  });

  it('трёхстороннее слияние: M с родителями E и D, общий предок B', () => {
    const frames = scenarioFrames(GIT_SCENARIOS.threeWay);
    expect(frames[1].res.out).toEqual(['B']);
    const merged = frames[2].res;
    expect(merged.repo.commits.M.parents).toEqual(['E', 'D']);
    expect(merged.repo.branches).toMatchObject({ main: 'M', feature: 'D' });
    expect(frames[3].res.out).toEqual(['Already up to date.']);
  });

  it('--no-ff создаёт слияние, --ff-only отказывается при расхождении', () => {
    const frames = scenarioFrames(GIT_SCENARIOS.ffOnly);
    expect(frames[1].res.created).toEqual(['M']);
    expect(frames[4].res.error).toBe(true);
    expect(frames[4].res.out[0]).toBe('fatal: Not possible to fast-forward, aborting.');
  });

  it('branch -d не удаляет невлитую ветку, -D удаляет', () => {
    const base = last(['git commit -m A', 'git switch -c work', 'git commit -m W', 'git switch main']).repo;
    expect(run(base, 'git branch -d work').out[0]).toBe("error: the branch 'work' is not fully merged");
    expect(run(base, 'git branch -D work').out[0]).toBe('Deleted branch work (was W).');
  });

  it('неизвестная команда — ошибка без изменения репозитория', () => {
    const repo = emptyRepo();
    const res = run(repo, 'git push');
    expect(res.error).toBe(true);
    expect(res.repo).toBe(repo);
  });
});

describe('переписывание истории (25/03)', () => {
  it('rebase main копирует F1–F3 поверх M2, старые остаются под old-feature', () => {
    const f = scenarioFrames(GIT_SCENARIOS.rebase);
    const after = f[2].res;
    expect(after.created).toEqual(['F1′', 'F2′', 'F3′']);
    expect(after.repo.commits['F1′'].parents).toEqual(['M2']);
    expect(after.repo.branches).toMatchObject({ feature: 'F3′', 'old-feature': 'F3', main: 'M2' });
    expect(after.repo.origHead).toBe('F3');
    // После удаления метки старые коммиты недостижимы
    const live = reachable(f[3].res.repo);
    expect(['F1', 'F2', 'F3'].some((c) => live.has(c))).toBe(false);
    // Журнал: finish, три pick, start
    expect(f[4].res.out.slice(0, 5).map((l) => l.split(': ')[1])).toEqual(['rebase (finish)', 'rebase (pick)', 'rebase (pick)', 'rebase (pick)', 'rebase (start)']);
    expect(f[5].res.repo.branches.feature).toBe('F3');
  });

  it('rebase на свою же основу — up to date; ветка позади — перемотка', () => {
    const repo = last(['git commit -m A', 'git switch -c f', 'git commit -m B']).repo;
    expect(run(repo, 'git rebase main').out).toEqual(['Current branch f is up to date.']);
    const behind = last(['git commit -m A', 'git branch f', 'git commit -m B', 'git switch f']).repo;
    const res = run(behind, 'git rebase main');
    expect(res.repo.branches.f).toBe('B');
    expect(res.created).toEqual([]);
  });

  it('rebase --onto main a переносит только B1, B2', () => {
    const res = scenarioFrames(GIT_SCENARIOS.onto)[1].res;
    expect(res.created).toEqual(['B1′', 'B2′']);
    expect(res.repo.commits['B1′'].parents).toEqual(['M1']);
    expect(res.repo.branches.a).toBe('A2');
  });

  it('cherry-pick: копия F2 на main, родитель M1', () => {
    const res = scenarioFrames(GIT_SCENARIOS.cherryPick)[1].res;
    expect(res.repo.commits['F2′'].parents).toEqual(['M1']);
    expect(res.repo.branches.main).toBe('F2′');
  });

  it('reflog: reset --hard HEAD~1, возврат по HEAD@{1}, удалённая ветка находится в журнале', () => {
    const f = scenarioFrames(GIT_SCENARIOS.reflog);
    expect(f[1].res.repo.branches.work).toBe('W1');
    expect(f[2].res.out.slice(0, 2)).toEqual(['W1 HEAD@{0}: reset: moving to HEAD~1', 'W2 HEAD@{1}: commit: W2']);
    expect(f[3].res.repo.branches.work).toBe('W2');
    expect(f[5].res.out).toEqual(['Deleted branch work (was W2).']);
    expect(f[6].res.out.slice(0, 2)).toEqual(['A HEAD@{0}: checkout: moving from work to main', 'W2 HEAD@{1}: reset: moving to HEAD@{1}']);
    expect(f[7].res.repo.branches.work).toBe('W2');
  });

  it('amend — новый коммит с тем же родителем', () => {
    const res = last(['git commit -m A', 'git commit -m B', 'git commit --amend']);
    expect(res.repo.commits['B′'].parents).toEqual(['A']);
    expect(reachable(res.repo).has('B')).toBe(false);
  });
});

describe('сценарии', () => {
  it('все шаги всех сценариев выполняются без ошибок, кроме задуманной', () => {
    for (const [name, s] of Object.entries(GIT_SCENARIOS) as [string, GitScenario][]) {
      for (const cmd of s.setup) expect(run(runAll(s.setup.slice(0, s.setup.indexOf(cmd))).at(-1)?.res.repo ?? emptyRepo(), cmd).error, `${name}: ${cmd}`).toBeFalsy();
      const errors = scenarioFrames(s).filter((f) => f.res.error).map((f) => f.cmd);
      expect(errors, name).toEqual(name === 'ffOnly' ? ['git merge --ff-only main'] : []);
    }
  });

  it('раскладка: у веток свои строки, недостижимые помечены', () => {
    const g = layout(scenarioFrames(GIT_SCENARIOS.threeWay)[2].res.repo);
    expect(g.lanes).toBe(2);
    const y = Object.fromEntries(g.nodes.map((n) => [n.id, n.y]));
    expect(y).toMatchObject({ A: 0, B: 0, E: 0, M: 0, C: 1, D: 1 });
    expect(g.edges).toHaveLength(6);
    expect(g.nodes.find((n) => n.id === 'M')?.head).toBe(true);
  });

  it('gitflow: тег v1.1.0 на коммите слияния release в main', () => {
    const repo = scenarioFrames(GIT_SCENARIOS.gitflow).at(-1)!.res.repo;
    expect(repo.commits[repo.tags['v1.1.0']].parents).toHaveLength(2);
  });
});

describe('bisect (25/04)', () => {
  it('десять подозреваемых, лучший — docs: cache notes с весом 5', () => {
    const s = bisectState(BISECT_HISTORY, '962ed67', ['3f6ccc0']);
    expect(s.suspects).toHaveLength(10);
    const w = Object.fromEntries(s.suspects.map((x) => [x.id, x.weight]));
    expect(w).toMatchObject({ a46fcd2: 1, '3972176': 2, b2f6c3b: 3, adf58c0: 3, '3be55a7': 4, e8ab06c: 4, '8c2ff47': 5, '083a3e8': 8, '76822ea': 9, '962ed67': 10 });
    expect(s.best).toEqual(['8c2ff47']);
  });

  it('путь git: 10 → 5 → 3 → 2 → 1, ответ 3be55a7', () => {
    let bad = '962ed67';
    const goods = ['3f6ccc0'];
    const sizes = [10];
    for (const pick of BISECT_GIT_PICKS) {
      expect(bisectState(BISECT_HISTORY, bad, goods).best).toContain(pick);
      if (isBad(BISECT_HISTORY, pick)) bad = pick;
      else goods.push(pick);
      sizes.push(bisectState(BISECT_HISTORY, bad, goods).suspects.length);
    }
    expect(sizes).toEqual([10, 5, 3, 2, 1]);
    expect(bad).toBe('3be55a7');
  });

  it('оценка roughly N steps', () => {
    expect([1, 2, 3, 4, 5, 10].map(estimateSteps)).toEqual([0, 0, 1, 1, 1, 2]);
  });
});

describe('три области (25/01)', () => {
  it('статусы совпадают с CodeSteps урока', () => {
    expect(areasSteps().slice(1).map((s) => statusXY(s.head, s.index, s.work))).toEqual(['??', 'A ', 'AM', ' M', 'M ', 'MM', '']);
  });
  it('D в обоих столбцах', () => {
    expect(statusXY('a', 'a', null)).toBe(' D');
    expect(statusXY('a', null, null)).toBe('D ');
  });
});

describe('объекты .git (25/02)', () => {
  it('после всех команд 3 blob, 4 tree, 2 commit; все ссылки ведут на существующие объекты', () => {
    const count = (t: string) => GIT_OBJECTS.filter((o) => o.type === t).length;
    expect([count('blob'), count('tree'), count('commit')]).toEqual([3, 4, 2]);
    const ids = new Set(GIT_OBJECTS.map((o) => o.id));
    for (const o of GIT_OBJECTS) for (const l of o.links) expect(ids.has(l), `${o.id} → ${l}`).toBe(true);
  });
  it('ветка dev появляется на шаге 8 без новых объектов', () => {
    expect(GIT_OBJECTS.filter((o) => o.step === 8)).toEqual([]);
    expect(refsAt(8)).toEqual([
      { name: 'main', target: 'f1387f3' },
      { name: 'dev', target: 'f1387f3' },
    ]);
  });
});
