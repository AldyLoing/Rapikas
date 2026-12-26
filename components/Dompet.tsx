/** Maskot: tersenyum kalau masih sisa, cemas kalau boncos. */
export default function Dompet({ boncos }: { boncos: boolean }) {
  return (
    <svg id="dompet" data-mood={boncos ? "boncos" : "aman"} viewBox="0 0 220 200" role="img" aria-label="Maskot dompet">
      <g stroke="#1d1033" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"><g className="senang"><rect x="58" y="14" width="96" height="60" rx="8" fill="#fff" transform="rotate(-9 106 44)"/><path d="M80 40l44-7" fill="none"/><circle cx="160" cy="42" r="22" fill="#ff6b4a"/></g>
      <path d="M22 118Q4 112 8 92M198 118q16-8 12-28" fill="none" className="senang"/><path d="M22 124Q4 134 10 156M198 124q16 10 10 32" fill="none" className="sedih"/>
      <path d="M72 176v14M142 176v14"/><rect x="22" y="58" width="176" height="120" rx="30" fill="#8f7bff"/><path d="M24 92h172" strokeDasharray="2 13" strokeWidth="4"/>
      <g fill="none"><path d="M74 122q8-11 16 0M126 122q8-11 16 0" className="senang"/><path d="M94 138q14 18 28 0z" fill="#ff6b4a" className="senang"/><path d="M94 154q14-14 28 0" className="sedih"/></g></g>
      <g fill="#1d1033" className="sedih"><circle cx="82" cy="122" r="7"/><circle cx="134" cy="122" r="7"/></g><path d="M150 128q10 15 0 20-10-5 0-20z" fill="#d8f1ff" stroke="#1d1033" strokeWidth="3" className="sedih"/><g fill="#ffb3d1"><circle cx="62" cy="138" r="8"/><circle cx="154" cy="138" r="8" className="senang"/></g></svg>
  );
}
