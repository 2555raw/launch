export type Coin = {
  mint: string;
  poolId: string;
  name: string;
  symbol: string;
  description: string;
  imgUrl: string;
  creator: string;
  createAt: number;
  marketCap: number; // USD
  volumeU: number; // USD
  finishingRate: number; // 0..100, progress to graduation
  migrated: boolean;
  website?: string;
  twitter?: string;
  telegram?: string;
};
