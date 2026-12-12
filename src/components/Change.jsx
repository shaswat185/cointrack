import { formatPercent, tone } from '../lib/format';

// The +/- sign carries the meaning too, so colour is never the only cue.
export const Change = ({ value }) => <span className={tone(value)}>{formatPercent(value)}</span>;
