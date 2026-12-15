import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

// 게임 루프·채널 연결이 effect 안에 있어 StrictMode 의 이중 실행을 피한다.
createRoot(document.getElementById('root')!).render(<App />);
