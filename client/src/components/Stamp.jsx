import { fullDate } from '../format.js';

export default function Stamp({ date, animate = false }) {
  return (
    <div className={`stamp ${animate ? 'stamp-land' : ''}`} aria-label={`Trip completed ${fullDate(date)}`}>
      <span>Done</span>
      <span className="text-[0.6rem]">{fullDate(date)}</span>
    </div>
  );
}
