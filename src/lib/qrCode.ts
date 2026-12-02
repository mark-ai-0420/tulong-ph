export interface QrMatrix {
  version: 3;
  ecLevel: 'M';
  size: 29;
  modules: boolean[][];
}

const VERSION = 3 as const;
const SIZE = 29 as const;
const DATA_CODEWORDS = 44;
const EC_CODEWORDS = 26;
const MAX_BYTE_PAYLOAD = 42; // 44 * 8 = 352 bits -> minus 4-bit mode & 8-bit length = 340 bits -> 42 bytes

// GF(256) tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i += 1) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

const RS_GENERATOR_26 = buildRsGenerator(EC_CODEWORDS);

function computeRsRemainder(data: Uint8Array): Uint8Array {
  const remainder = new Uint8Array(EC_CODEWORDS);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ remainder[0];
    for (let j = 0; j < EC_CODEWORDS - 1; j += 1) {
      remainder[j] = remainder[j + 1] ^ gfMul(RS_GENERATOR_26[j + 1], factor);
    }
    remainder[EC_CODEWORDS - 1] = gfMul(RS_GENERATOR_26[EC_CODEWORDS], factor);
  }
  return remainder;
}

function encodeDataCodewords(payloadBytes: Uint8Array): Uint8Array {
  if (payloadBytes.length === 0 || payloadBytes.length > MAX_BYTE_PAYLOAD) {
    throw new Error(`QR Version 3-M supports 1..${MAX_BYTE_PAYLOAD} UTF-8 bytes; received ${payloadBytes.length}.`);
  }

  const bits: number[] = [];
  const pushBits = (value: number, width: number) => {
    for (let i = width - 1; i >= 0; i -= 1) {
      bits.push((value >>> i) & 1);
    }
  };

  // Byte mode indicator (0100) + 8-bit character count + UTF-8 payload bytes
  pushBits(0b0100, 4);
  pushBits(payloadBytes.length, 8);
  for (let i = 0; i < payloadBytes.length; i += 1) {
    pushBits(payloadBytes[i], 8);
  }

  const totalDataBits = DATA_CODEWORDS * 8;
  const terminatorLen = Math.min(4, totalDataBits - bits.length);
  for (let i = 0; i < terminatorLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(DATA_CODEWORDS);
  const byteCount = bits.length / 8;
  for (let i = 0; i < byteCount; i += 1) {
    let byte = 0;
    for (let b = 0; b < 8; b += 1) {
      byte = (byte << 1) | bits[i * 8 + b];
    }
    codewords[i] = byte;
  }

  const padBytes = [0xec, 0x11];
  for (let i = byteCount; i < DATA_CODEWORDS; i += 1) {
    codewords[i] = padBytes[(i - byteCount) % 2];
  }
  return codewords;
}

function computeFormatBits(maskPattern: number): number {
  // Error correction level M = 0b00
  const data = (0b00 << 3) | (maskPattern & 0b111);
  let rem = data << 10;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((rem >>> bit) & 1) {
      rem ^= 0x537 << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function maskCondition(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0: return (row + col) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return col % 3 === 0;
    case 3: return (row + col) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default: return false;
  }
}

function buildBaseTemplate(): { modules: boolean[][]; isFunction: boolean[][] } {
  const modules = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));
  const isFunction = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return;
    modules[r][c] = dark;
    isFunction[r][c] = true;
  };

  // Finder patterns + 1-module white separators
  const drawFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onOuterBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(top + dr, left + dc, inOuter && (onOuterBorder || inCenter));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, SIZE - 7);
  drawFinder(SIZE - 7, 0);

  // Version 3 single alignment pattern centered at (22, 22)
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFunc(22 + dr, 22 + dc, dist !== 1);
    }
  }

  // Timing patterns
  for (let i = 8; i < SIZE - 8; i += 1) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Reserve format info areas and fixed dark module (4 * V + 9 = 21, col 8)
  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = SIZE - 8; i < SIZE; i += 1) {
    setFunc(8, i, false);
    setFunc(i, 8, false);
  }
  setFunc(4 * VERSION + 9, 8, true);

  return { modules, isFunction };
}

function placeFormatBits(modules: boolean[][], formatBits: number): void {
  // Primary copy around top-left finder (bit 14 -> (8,0) .. bit 0 -> (0,8))
  const primaryCoords: [number, number][] = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  // Secondary copy split between bottom-left (col 8) and top-right (row 8)
  const secondaryCoords: [number, number][] = [
    [SIZE - 1, 8], [SIZE - 2, 8], [SIZE - 3, 8], [SIZE - 4, 8], [SIZE - 5, 8], [SIZE - 6, 8], [SIZE - 7, 8],
    [8, SIZE - 8], [8, SIZE - 7], [8, SIZE - 6], [8, SIZE - 5], [8, SIZE - 4], [8, SIZE - 3], [8, SIZE - 2], [8, SIZE - 1],
  ];

  for (let i = 0; i < 15; i += 1) {
    const bit = ((formatBits >>> (14 - i)) & 1) === 1;
    const [r1, c1] = primaryCoords[i];
    const [r2, c2] = secondaryCoords[i];
    modules[r1][c1] = bit;
    modules[r2][c2] = bit;
  }
}

function evaluatePenalty(modules: boolean[][]): number {
  let penalty = 0;

  // Rule 1: adjacent modules in row/column with same color (5+ -> 3 + (len - 5))
  for (let r = 0; r < SIZE; r += 1) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < SIZE; c += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < SIZE; c += 1) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < SIZE; r += 1) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < SIZE - 1; r += 1) {
    for (let c = 0; c < SIZE - 1; c += 1) {
      const color = modules[r][c];
      if (modules[r][c + 1] === color && modules[r + 1][c] === color && modules[r + 1][c + 1] === color) {
        penalty += 3;
      }
    }
  }

  // Rule 3: finder-like patterns in rows/cols
  const matchesFinderPattern = (line: boolean[], start: number) => {
    const p1 = [true, false, true, true, true, false, true, false, false, false, false];
    const p2 = [false, false, false, false, true, false, true, true, true, false, true];
    let m1 = true;
    let m2 = true;
    for (let i = 0; i < 11; i += 1) {
      if (line[start + i] !== p1[i]) m1 = false;
      if (line[start + i] !== p2[i]) m2 = false;
    }
    return m1 || m2;
  };
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c <= SIZE - 11; c += 1) {
      if (matchesFinderPattern(modules[r], c)) penalty += 40;
    }
  }
  for (let c = 0; c < SIZE; c += 1) {
    const colLine = Array.from({ length: SIZE }, (_, r) => modules[r][c]);
    for (let r = 0; r <= SIZE - 11; r += 1) {
      if (matchesFinderPattern(colLine, r)) penalty += 40;
    }
  }

  // Rule 4: balance of dark modules
  let darkCount = 0;
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (modules[r][c]) darkCount += 1;
    }
  }
  const percent = (darkCount * 100) / (SIZE * SIZE);
  const k = Math.floor(Math.abs(percent - 50) / 5);
  penalty += k * 10;

  return penalty;
}

export function encodeQrVersion3M(payload: string): QrMatrix {
  const payloadBytes = new TextEncoder().encode(payload);
  const dataCodewords = encodeDataCodewords(payloadBytes);
  const ecCodewords = computeRsRemainder(dataCodewords);

  const allCodewords = new Uint8Array(DATA_CODEWORDS + EC_CODEWORDS);
  allCodewords.set(dataCodewords, 0);
  allCodewords.set(ecCodewords, DATA_CODEWORDS);

  const { modules: baseModules, isFunction } = buildBaseTemplate();

  // Place codeword bits in zigzag order (MSB first)
  let bitIdx = 0;
  const totalBits = allCodewords.length * 8;
  let upward = true;
  for (let rightCol = SIZE - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1; // Skip vertical timing pattern column
    for (let step = 0; step < SIZE; step += 1) {
      const row = upward ? SIZE - 1 - step : step;
      for (let offset = 0; offset < 2; offset += 1) {
        const col = rightCol - offset;
        if (isFunction[row][col]) continue;
        let bit = false;
        if (bitIdx < totalBits) {
          const byte = allCodewords[bitIdx >>> 3];
          bit = ((byte >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx += 1;
        }
        baseModules[row][col] = bit;
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestModules = baseModules;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.map((row, r) =>
      row.map((val, c) => (isFunction[r][c] ? val : maskCondition(mask, r, c) ? !val : val))
    );
    placeFormatBits(candidate, computeFormatBits(mask));
    const penalty = evaluatePenalty(candidate);
    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  void bestMask;
  return {
    version: VERSION,
    ecLevel: 'M',
    size: SIZE,
    modules: bestModules,
  };
}
