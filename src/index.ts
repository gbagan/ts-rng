export abstract class RandomGenerator {
  abstract random(): number;

  int(min: number, max: number) {
    return Math.floor(this.random() * (max - min + 1)) + min;
  }

  float(min: number, max: number) {
    return this.random() * (max - min) + min;
  }

  bool() {
    return this.random() < 0.5;
  }

  shuffle<A>(arr: readonly A[]): A[] {
    const res = arr.slice();
    for (let i = res.length-1; i >= 0; i--) {
      const j = this.int(0, i);
      const tmp = res[i]!;
      res[i] = res[j]!;
      res[j] = tmp;
    }
    return res;
  }

  pick<A>(arr: readonly A[]): A | undefined {
    if (arr.length === 0) return undefined;
    return arr[this.int(0, arr.length - 1)];
  }

  weightedPick<A>(arr: readonly A[], w: (val: A) => number): A | undefined {
    const n = arr.length;
    if (n === 0) return undefined;
    let total = 0;
    const prefixSums: number[] = new Array(n);
    for (let i = 0; i < n; i++) {
      const v = w(arr[i]!);
      if (v < 0) throw new Error(`Weight at index ${i} is negative`);
      total += v;
      prefixSums[i] = total;
    }
    if (total === 0) throw new Error("Sum of weights must be > 0");

    const r = this.random() * total;

    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (r < prefixSums[mid]!) {
        hi = mid;
      } else {
        lo = mid + 1;
      }
    }

    return arr[lo];
  }

  draw<A>(arr: A[]): A | undefined {
    if (arr.length === 0) return undefined;
    const last = arr.length - 1;
    const idx = this.int(0, last);
    const item = arr[idx];
    arr[idx]! = arr[last]!;
    arr.pop();
    return item;
  }
}

class Xoroshiro128Plus extends RandomGenerator {
  #s0h: number;
  #s0l: number;
  #s1h: number;
  #s1l: number;

  constructor(s0h: number, s0l: number, s1h: number, s1l: number) {
    super();
    this.#s0h = s0h >>> 0;
    this.#s0l = s0l >>> 0;
    this.#s1h = s1h >>> 0; 
    this.#s1l = s1l >>> 0;
  }

  #next(): [number, number] {
    // result = s0 + s1
    const rl = (this.#s0l + this.#s1l) >>> 0;
    const rh = (this.#s0h + this.#s1h + (rl < this.#s0l ? 1 : 0)) >>> 0;

    this.#s1h ^= this.#s0h;
    this.#s1l ^= this.#s0l;

    // s0 = rotl(s0, 24) ^ s1 ^ (s1 << 16)
    const prev_s0h = this.#s0h;
    this.#s0h = (((this.#s0h << 24) | (this.#s0l >>>  8)) ^ this.#s1h ^ ((this.#s1h << 16) | (this.#s1l >>> 16))) >>> 0;
    this.#s0l = (((this.#s0l << 24) | (prev_s0h >>> 8)) ^ this.#s1l ^ (this.#s1l << 16)) >>> 0;

    // s1 = rotl(s1, 37)
    const t = this.#s1h;
    this.#s1h = (((this.#s1l << 5) | (t >>> 27))) >>> 0;
    this.#s1l = (((t << 5) | (this.#s1l >>> 27))) >>> 0;

    return [rh, rl];
  }

  random() {
    const [hi, lo] = this.#next();
    return (hi * 0x200000 + (lo >>> 11)) / 0x20000000000000;
  }
}

function splitmix32(seed: number) {
  return function() {
    seed = (seed + 0x9e3779b9) >>> 0;
    let z = seed;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
}

export function xoroshiro128Plus(seed?: number) {
  if (seed === undefined) {
    const array = new Uint32Array(4);
    let s0h, s0l, s1h, s1l;
    do {
      crypto.getRandomValues(array);
      s0h = array[0]!;
      s0l = array[1]!;
      s1h = array[2]!;
      s1l = array[3]!;
    } while ((s0h | s0l | s1h | s1l) === 0);
    return new Xoroshiro128Plus(s0h, s0l, s1h, s1l);
  } else {
    const rand = splitmix32(seed >>> 0);
    let s0h, s0l, s1h, s1l;
    do {
      s0h = rand();
      s0l = rand();
      s1h = rand();
      s1l = rand();
    } while ((s0h | s0l | s1h | s1l) === 0);
    return new Xoroshiro128Plus(s0h, s0l, s1h, s1l);
  }
}