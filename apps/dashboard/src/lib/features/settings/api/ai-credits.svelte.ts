import { BaseApi, classroomio } from '$lib/utils/services/api';
import type { AiUsageData, GetLeaderboardRequest, GetUsageRequest, LeaderboardData } from '../utils/types';

class AiCreditsApi extends BaseApi {
  usage = $state<AiUsageData | null>(null);
  leaderboard = $state<LeaderboardData | null>(null);

  async fetchAll() {
    await Promise.all([this.fetchUsage(), this.fetchLeaderboard()]);
  }

  async fetchUsage() {
    await this.execute<GetUsageRequest>({
      requestFn: () => classroomio.agent.usage.$get(),
      logContext: 'fetching AI usage',
      onSuccess: (result) => {
        this.usage = result.data;
      }
    });
  }

  async fetchLeaderboard() {
    await this.execute<GetLeaderboardRequest>({
      requestFn: () => classroomio.agent.usage.leaderboard.$get(),
      logContext: 'fetching AI usage leaderboard',
      onSuccess: (result) => {
        this.leaderboard = result.data;
      }
    });
  }
}

export const aiCreditsApi = new AiCreditsApi();
