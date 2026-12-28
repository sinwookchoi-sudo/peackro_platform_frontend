type Props = { msg: string | null; onUndo?: () => void };

export function Toast({ msg, onUndo }: Props) {
  if (!msg) return null;
  return (
    <div className="toast" role="status">
      <span>{msg}</span>
      {onUndo && <button onClick={onUndo}>되돌리기</button>}
    </div>
  );
}
