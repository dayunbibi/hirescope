// Open job counts for one day, saved by the daily scrape
export type TrendPoint = {
  day: string; // YYYY-MM-DD
  total: number;
  skills: Record<string, number>;
};