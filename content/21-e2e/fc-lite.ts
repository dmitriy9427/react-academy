// Мини-fast-check: эталон задачи «property-based с нуля» и окружение для задачи, где свойство пишет ученик.
export const FC_LITE = `
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fc = {
  integer({ min = -100, max = 100 } = {}) {
    const target = Math.min(Math.max(0, min), max);
    return {
      generate: (rand) => min + Math.floor(rand() * (max - min + 1)),
      *shrink(value) {
        if (value === target) return;
        yield target;
        let d = Math.trunc((value - target) / 2);
        while (d !== 0) {
          if (value - d !== target) yield value - d;
          d = Math.trunc(d / 2);
        }
        const step = value - Math.sign(value - target);
        if (step !== target) yield step;
      },
    };
  },

  array(item, { maxLength = 10 } = {}) {
    return {
      generate: (rand) => Array.from({ length: Math.floor(rand() * (maxLength + 1)) }, () => item.generate(rand)),
      *shrink(xs) {
        if (xs.length === 0) return;
        yield [];
        for (let size = Math.floor(xs.length / 2); size > 0; size = Math.floor(size / 2)) {
          for (let start = 0; start + size <= xs.length; start += size) {
            yield [...xs.slice(0, start), ...xs.slice(start + size)];
          }
        }
        for (let i = 0; i < xs.length; i++) {
          for (const smaller of item.shrink(xs[i])) yield [...xs.slice(0, i), smaller, ...xs.slice(i + 1)];
        }
      },
    };
  },

  property(...args) {
    const predicate = args.pop();
    return { arbs: args, predicate };
  },

  check({ arbs, predicate }, { numRuns = 100, seed = 42 } = {}) {
    const fails = (values) => {
      try {
        return predicate(...values) === false;
      } catch {
        return true;
      }
    };
    const rand = mulberry32(seed);
    for (let run = 1; run <= numRuns; run++) {
      let values = arbs.map((arb) => arb.generate(rand));
      if (!fails(values)) continue;
      let shrinks = 0;
      let improved = true;
      while (improved) {
        improved = false;
        for (let i = 0; i < arbs.length && !improved; i++) {
          for (const candidate of arbs[i].shrink(values[i])) {
            const next = values.map((v, j) => (j === i ? candidate : v));
            if (fails(next)) {
              values = next;
              shrinks++;
              improved = true;
              break;
            }
          }
        }
      }
      return { failed: true, counterexample: values, numRuns: run, shrinks };
    }
    return { failed: false };
  },

  assert(property, options) {
    const result = fc.check(property, options);
    if (result.failed) {
      throw new Error(
        'Property failed after ' + result.numRuns + ' runs: counterexample ' +
          JSON.stringify(result.counterexample) + ' (shrunk ' + result.shrinks + ' times)',
      );
    }
  },
};
`;
