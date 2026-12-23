// 상품 이름을 낱말 단위로 끊어, 글자를 화면 폭에 맞게 키울 수 있게 한다.
const widthOf = (s) => [...s].reduce((n, c) => n + (c.codePointAt(0) < 0x2e80 ? 0.62 : 1), 0);
const seg = globalThis.Intl?.Segmenter ? new Intl.Segmenter('ja', { granularity: 'word' }) : { segment: (s) => [{ segment: s, isWordLike: true }] };
const LONG = 9;
// 사전에 없어 엉뚱하게 끊기는 가타카나 낱말
const WORDS = ['クレンジング', 'セラム', 'リペア', 'ミノン', 'マイクロ', 'スーパー', 'ティント', 'リップ', 'キッコーマン', 'ソイフーズ', 'ウィンザー', 'ニュートン', 'ビヨンド', 'スイーツ', 'スキン', 'シーフード', 'ローション', 'ブラック', 'モイスト', 'ミルク', 'クリーム', 'オイル', 'せっけん', 'スムース', 'パーフェクト', 'フォーカス', 'ドラマティック', 'スキンセンサー', 'スムーザー', 'ウォータリー', 'フェアトレード', 'インスタント', 'ヌードル', 'オートミール', 'プレミアム', 'スキンケア', 'シャンプー', 'カンパニー', 'グッドスマイル', 'チョコモナカ', 'ジャンボ', 'キッチン', 'タオル', 'オーガニック', 'ノンアルコール', 'ハイボール', 'ヴォルカニック', 'ドゥーブル', 'フロマージュ', 'スタディ', 'プランナー', 'ハードワックス', 'センシュアル', 'タッチ', 'バーモント', 'カレー', '超吸収', '激吸収', '敏感肌用', '化粧水', '薬用', '浸透美白', '乳液', '酒場の'];
const cut = new RegExp(`(${WORDS.sort((a, b) => b.length - a.length).join('|')})`);

// 화면에서만 바꾼다. 저장과 비교에는 원문을 쓴다. 글꼴에 없는 붙임표는 보통 붙임표로 쓴다.
const shown = (raw) => raw.replace(/[®™©]/g, '').replace(/[\u2010\u2011]/g, '-');

export const layoutName = (raw, lang) => (lang === 'en' ? layoutEn(raw) : layoutJa(raw));

function layoutJa(raw) {
  const name = shown(raw);
  const tokens = name.trim().split(/[\s\u3000]+/).flatMap((t) => t.split(/(?=[「（(【])/)).filter(Boolean);
  const parts = tokens.map((t) => {
    if (widthOf(t) <= LONG) return [t];
    const out = [];
    for (const chunk of t.split(cut).filter(Boolean)) {
      const known = WORDS.includes(chunk);
      for (const { segment, isWordLike } of known ? [{ segment: chunk, isWordLike: true }] : seg.segment(chunk)) {
        const prev = out[out.length - 1];
        // 한 글자 조각, 문장부호, 긴소리표는 앞말에 붙인다.
        if (prev && (/[「（(【]$/.test(prev) || !isWordLike || segment.length === 1 || /^[ー・」）)】]/.test(segment))) out[out.length - 1] += segment;
        else out.push(segment);
      }
    }
    return out;
  });
  const longestToken = Math.max(...tokens.map(widthOf));
  const longestPiece = Math.max(...parts.flat().map(widthOf));
  const len = Math.max(4.2, longestToken <= LONG ? longestToken : Math.max(LONG, longestPiece));
  return { parts, len: Math.round(len * 100) / 100 };
}

// 굵은 영문 글꼴에서 글자마다 차지하는 폭(em)
const enWidth = (s) => [...s].reduce((n, c) => n + (/[iIlj.,'’!|]/.test(c) ? 0.32 : /[ftr\-()\/]/.test(c) ? 0.42 : /[mwMW%@]/.test(c) ? 0.94 : /[A-Z&+]/.test(c) ? 0.72 : 0.62), 0);
function layoutEn(raw) {
  const parts = shown(raw).trim().split(/\s+/).map((t) => t.split(/(?<=[-/])(?=.)/));
  const len = Math.max(5, ...parts.flat().map(enWidth));
  return { parts, len: Math.round(len * 100) / 100 };
}

export const photoUrl = (name) => `https://www.google.com/search?udm=2&hl=ko&q=${encodeURIComponent(name)}`;
