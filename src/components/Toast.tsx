export function Toast({ msg, onUndo }: { msg: string | null; onUndo: () => void }) {
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      <span>{msg}</span>
      <button onClick={onUndo}>되돌리기</button>
    </div>
  );
}
