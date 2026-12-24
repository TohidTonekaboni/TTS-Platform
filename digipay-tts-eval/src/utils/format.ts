import dayjs from 'dayjs';

export const formatDate = (iso: string) => dayjs(iso).format('DD MMM YYYY');
export const formatDateTime = (iso: string) => dayjs(iso).format('DD MMM YYYY, HH:mm');
export const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
