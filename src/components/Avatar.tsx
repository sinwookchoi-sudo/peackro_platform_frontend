/** 회사 이름 첫 글자로 만든 정사각 썸네일. 이름마다 같은 색이 나온다. */
const TONES = ['#ffe3cf', '#dff3e9', '#e1ecff', '#f6e3ff', '#fff1c7', '#ffe0e3', '#dcf4f7'];
const INKS = ['#c2520a', '#1c7a55', '#2b5cc4', '#8a3fb5', '#9a6a00', '#c23a4a', '#1a7f8c'];

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const i = h % TONES.length;
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42), background: TONES[i], color: INKS[i] }}
    >
      {name.trim().charAt(0)}
    </span>
  );
}
