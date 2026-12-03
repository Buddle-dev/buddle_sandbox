import { formatDate, yearOf } from './format';

it('formats in Asia/Seoul', () => {
  expect(formatDate('2024-06-22T07:04:50.151Z')).toBe('2024.06.22');
  // UTC 15:40 = 서울 다음 날 00:40
  expect(formatDate('2022-10-15T15:40:22.987Z')).toBe('2022.10.16');
  expect(yearOf('2022-12-31T16:00:00Z')).toBe('2023');
});
